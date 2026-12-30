package com.example.aiassessmentgenerator.service;

import java.util.Locale;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import com.fasterxml.jackson.databind.ObjectMapper;

import com.example.aiassessmentgenerator.dto.CodingRequest;
import com.example.aiassessmentgenerator.dto.CodingResponse;

@Service
public class CodingAIService {

    private static final Logger logger =
            LoggerFactory.getLogger(CodingAIService.class);

    private final LlmClientService llmClientService;
    private final ObjectMapper objectMapper;

    public CodingAIService(LlmClientService llmClientService) {
        this.llmClientService = llmClientService;
        this.objectMapper = new ObjectMapper();
    }

    public CodingResponse generateCodingQuestions(CodingRequest request) {

        String rawTopic = request.getTopic() == null ? "" : request.getTopic().trim();
        String language = request.getLanguage() == null ? "" : request.getLanguage().trim();
        String difficulty = request.getDifficulty() == null ? "Medium" : request.getDifficulty().trim();
        int count = request.getNumberOfQuestions();

        if (rawTopic.isBlank()) {
            throw new IllegalArgumentException("Topic is required.");
        }
        if (count < 1 || count > 20) {
            throw new IllegalArgumentException("Number of questions must be between 1 and 20.");
        }

        String effectiveTopic = (language.isBlank() || "General".equalsIgnoreCase(language)
                || rawTopic.toLowerCase(Locale.ROOT).contains(language.toLowerCase(Locale.ROOT)))
                ? rawTopic
                : language + " - " + rawTopic;

        String systemPrompt = """
                You are an experienced programming interviewer creating coding problems.
                Return ONLY valid JSON (no markdown, no code fences) matching this exact structure:
                {"questions":[{"title":"...","problemStatement":"...","constraints":"...","inputFormat":"...","outputFormat":"...","sampleCases":[{"input":"...","output":"..."}],"explanation":"Step-by-step algorithm explanation."}]}
                Rules:
                - Every question must stay strictly within the requested language/subject.
                - Include at least 2 accurate sample test cases per question.
                - Constraints must include realistic limits (e.g., 1 <= N <= 10^5).
                - Verify every sample output matches the problem statement and input format.
                """;

        String userPrompt = """
                Generate exactly %d coding questions strictly about %s.
                Difficulty: %s
                Language / Subject: %s
                Do NOT mix unrelated programming languages.
                Return JSON only with exactly %d items in "questions".
                """.formatted(
                count,
                effectiveTopic,
                difficulty,
                language.isBlank() ? effectiveTopic : language,
                count);

        long start = System.currentTimeMillis();
        String raw = llmClientService.generateJson(systemPrompt, userPrompt);
        logger.info("Coding AI call (provider={}, topic='{}', count={}) finished in {} ms",
                llmClientService.isGeminiActive() ? "gemini" : "ollama",
                effectiveTopic, count, System.currentTimeMillis() - start);

        try {
            String clean = stripMarkdownFences(raw);
            CodingResponse response = objectMapper.readValue(clean, CodingResponse.class);
            if (response == null || response.getQuestions() == null || response.getQuestions().isEmpty()) {
                throw new IllegalStateException("AI did not return any coding questions.");
            }
            return response;
        } catch (IllegalStateException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new IllegalStateException("Unable to parse generated coding questions JSON: " + ex.getMessage(), ex);
        }
    }

    private String stripMarkdownFences(String raw) {
        if (raw == null || raw.isBlank()) {
            throw new IllegalStateException("AI returned an empty response.");
        }
        String trimmed = raw.trim();
        if (trimmed.startsWith("```")) {
            trimmed = trimmed.replaceFirst("^```(?:json)?\\s*", "");
            trimmed = trimmed.replaceFirst("\\s*```$", "");
        }
        return trimmed.trim();
    }
}
