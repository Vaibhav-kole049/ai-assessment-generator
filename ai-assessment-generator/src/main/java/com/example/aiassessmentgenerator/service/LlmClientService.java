package com.example.aiassessmentgenerator.service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

/**
 * Unified LLM client supporting:
 * - Google Gemini API (Flash) via REST when GEMINI_API_KEY is configured
 * - Local Ollama via Spring AI ChatClient as fallback / offline mode
 */
@Service
public class LlmClientService {

    private static final Logger logger =
            LoggerFactory.getLogger(LlmClientService.class);

    private final ChatClient ollamaChatClient;
    private final HttpClient httpClient;
    private final ObjectMapper objectMapper;

    @Value("${ai.provider:auto}")
    private String provider;

    @Value("${ai.gemini.api-key:}")
    private String geminiApiKey;

    @Value("${ai.gemini.model:gemini-flash-latest}")
    private String geminiModel;

    @Value("${ai.gemini.base-url:https://generativelanguage.googleapis.com/v1beta}")
    private String geminiBaseUrl;

    @Value("${spring.ai.ollama.chat.options.model:qwen2.5:3b-instruct}")
    private String ollamaModel;

    public LlmClientService(ChatClient.Builder builder) {
        this.ollamaChatClient = builder.build();
        this.httpClient = HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(Duration.ofSeconds(15))
                .build();
        this.objectMapper = new ObjectMapper();
    }

    public boolean isGeminiActive() {
        String mode = provider == null ? "auto" : provider.trim().toLowerCase();
        boolean hasKey = geminiApiKey != null && !geminiApiKey.isBlank();
        if ("gemini".equals(mode)) {
            return true;
        }
        if ("ollama".equals(mode)) {
            return false;
        }
        // auto: prefer Gemini when API key is configured
        return hasKey;
    }

    public Map<String, Object> getStatus() {
        boolean hasKey = geminiApiKey != null && !geminiApiKey.isBlank();
        boolean usingGemini = isGeminiActive() && hasKey;
        return Map.of(
                "provider", usingGemini ? "gemini" : "ollama",
                "model", usingGemini ? geminiModel : ollamaModel,
                "geminiConfigured", hasKey,
                "configuredMode", provider == null ? "auto" : provider
        );
    }

    public String generateJson(String systemPrompt, String userPrompt) {
        if (isGeminiActive()) {
            if (geminiApiKey == null || geminiApiKey.isBlank()) {
                throw new IllegalStateException(
                        "AI provider is set to 'gemini', but GEMINI_API_KEY is not set.");
            }
            return callGemini(systemPrompt, userPrompt);
        }
        return callOllama(systemPrompt, userPrompt);
    }

    private String callGemini(String systemPrompt, String userPrompt) {
        try {
            return invokeGeminiModel(geminiModel, systemPrompt, userPrompt);
        } catch (IllegalStateException firstError) {
            // If primary Flash model times out or is overloaded (503/429), retry once
            // with the lighter/faster gemini-flash-lite-latest alias.
            String msg = firstError.getMessage() == null ? "" : firstError.getMessage().toLowerCase();
            boolean shouldFallback = !"gemini-flash-lite-latest".equalsIgnoreCase(geminiModel)
                    && (msg.contains("timed out") || msg.contains("503") || msg.contains("429"));
            if (shouldFallback) {
                logger.warn("Primary Gemini model '{}' failed ({}). Retrying with 'gemini-flash-lite-latest'...",
                        geminiModel, firstError.getMessage());
                return invokeGeminiModel("gemini-flash-lite-latest", systemPrompt, userPrompt);
            }
            throw firstError;
        }
    }

    private String invokeGeminiModel(String model, String systemPrompt, String userPrompt) {
        try {
            String url = geminiBaseUrl.replaceAll("/+$", "")
                    + "/models/" + model + ":generateContent";

            Map<String, Object> payload = Map.of(
                    "system_instruction", Map.of(
                            "parts", List.of(Map.of("text", systemPrompt))
                    ),
                    "contents", List.of(Map.of(
                            "role", "user",
                            "parts", List.of(Map.of("text", userPrompt))
                    )),
                    "generationConfig", Map.of(
                            "responseMimeType", "application/json",
                            "temperature", 0.2,
                            "maxOutputTokens", 4096
                    )
            );

            String requestBody = objectMapper.writeValueAsString(payload);

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .timeout(Duration.ofSeconds(60))
                    .header("Content-Type", "application/json")
                    .header("x-goog-api-key", geminiApiKey.trim())
                    .POST(HttpRequest.BodyPublishers.ofString(requestBody))
                    .build();

            long start = System.currentTimeMillis();
            HttpResponse<String> response = httpClient.send(
                    request, HttpResponse.BodyHandlers.ofString());
            long elapsed = System.currentTimeMillis() - start;

            if (response.statusCode() == 401 || response.statusCode() == 403) {
                throw new IllegalStateException(
                        "Gemini API key rejected (HTTP " + response.statusCode()
                                + "). Check your GEMINI_API_KEY.");
            }
            if (response.statusCode() == 429) {
                throw new IllegalStateException(
                        "Gemini API free-tier rate limit reached (HTTP 429). Please wait a moment and try again.");
            }
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                logger.error("Gemini API error ({}): {}", response.statusCode(), response.body());
                throw new IllegalStateException(
                        "Gemini API error (HTTP " + response.statusCode() + ").");
            }

            JsonNode root = objectMapper.readTree(response.body());
            JsonNode parts = root.path("candidates")
                    .path(0)
                    .path("content")
                    .path("parts");

            String text = "";
            if (parts.isArray()) {
                for (JsonNode part : parts) {
                    if (part.path("thought").asBoolean(false)) {
                        continue;
                    }
                    String candidate = part.path("text").asText("");
                    if (!candidate.isBlank()) {
                        text = candidate;
                    }
                }
            }

            if (text.isBlank()) {
                throw new IllegalStateException("Gemini API returned an empty response.");
            }

            logger.info("Gemini ({}) responded in {} ms", model, elapsed);
            return text;
        } catch (java.net.http.HttpTimeoutException ex) {
            throw new IllegalStateException(
                    "Gemini API (" + model + ") timed out. Check internet speed or try fewer questions.", ex);
        } catch (IllegalStateException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new IllegalStateException("Gemini API request failed: " + ex.getMessage(), ex);
        }
    }

    private String callOllama(String systemPrompt, String userPrompt) {
        return ollamaChatClient.prompt()
                .system(systemPrompt)
                .user(userPrompt)
                .call()
                .content();
    }
}
