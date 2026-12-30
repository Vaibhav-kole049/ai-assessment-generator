package com.example.aiassessmentgenerator.service;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import com.example.aiassessmentgenerator.dto.McqRequest;
import com.example.aiassessmentgenerator.dto.McqResponse;
import com.example.aiassessmentgenerator.dto.McqResponse.McqQuestion;
import com.example.aiassessmentgenerator.dto.McqResponse.Option;

@Service
public class AssessmentAIService {

    private static final Logger logger =
            LoggerFactory.getLogger(AssessmentAIService.class);

    private static final int MAX_BATCH_SIZE = 5;
    private static final long MAX_TOTAL_MS = 60_000L;
    private static final int MAX_STALLED_ROUNDS = 2;

    private static final String[] SUBTOPIC_ANGLES = {
            "fundamental concepts, syntax, and definitions",
            "methods, constructors, keywords, and modifiers",
            "comparisons, differences, and best practices",
            "rules, edge cases, exceptions, and common mistakes"
    };

    private final LlmClientService llmClientService;
    private final McqQualityValidator qualityValidator;
    private final ObjectMapper objectMapper;

    public AssessmentAIService(
            LlmClientService llmClientService,
            McqQualityValidator qualityValidator) {

        this.llmClientService = llmClientService;
        this.qualityValidator = qualityValidator;
        this.objectMapper = new ObjectMapper();
    }

    public McqResponse generateMcqs(McqRequest request) {

        String rawTopic = request.getTopic() == null ? "" : request.getTopic().trim();
        String language = request.getLanguage() == null ? "" : request.getLanguage().trim();
        String difficulty = request.getDifficulty() == null ? "Medium" : request.getDifficulty().trim();
        int totalRequested = request.getNumberOfQuestions();

        if (rawTopic.isBlank()) {
            throw new IllegalArgumentException("Topic is required.");
        }
        if (totalRequested < 1 || totalRequested > 30) {
            throw new IllegalArgumentException("Number of questions must be between 1 and 30.");
        }

        String effectiveTopic = buildEffectiveTopic(language, rawTopic);

        List<McqQuestion> collected = new ArrayList<>();
        Set<String> seenQuestions = new HashSet<>();
        List<String> lastIssues = List.of();

        int effectiveBatchSize = llmClientService.isGeminiActive()
                ? Math.min(totalRequested, 15)
                : MAX_BATCH_SIZE;
        int idealBatches = (int) Math.ceil((double) totalRequested / effectiveBatchSize);
        int maxRounds = Math.min(6, idealBatches + 3);
        int stalledRounds = 0;

        long startAll = System.currentTimeMillis();

        // Keep every valid, unique question from each response. Rotate subtopic focus
        // each round and stop cleanly on consecutive stalls or time budget.
        for (int round = 1; round <= maxRounds && collected.size() < totalRequested; round++) {
            long elapsed = System.currentTimeMillis() - startAll;
            if (round > 1 && elapsed >= MAX_TOTAL_MS) {
                logger.info("MCQ time budget reached ({} ms); returning {}/{} questions",
                        elapsed, collected.size(), totalRequested);
                break;
            }

            int remaining = totalRequested - collected.size();
            int batchCount = Math.min(remaining, effectiveBatchSize);
            String angle = SUBTOPIC_ANGLES[(round - 1) % SUBTOPIC_ANGLES.length];

            List<McqQuestion> candidates;
            try {
                candidates = requestBatch(
                        effectiveTopic,
                        language,
                        rawTopic,
                        difficulty,
                        batchCount,
                        angle,
                        collected
                );
            } catch (Exception e) {
                String msg = e.getMessage() == null ? "Unknown AI error" : e.getMessage();
                lastIssues = List.of(msg);
                stalledRounds++;
                logger.warn("MCQ round {} failed: {}", round, msg);
                // Don't keep retrying on Gemini auth/rate-limit/timeout errors
                if (msg.contains("Gemini API")) {
                    break;
                }
                if (stalledRounds >= MAX_STALLED_ROUNDS && !collected.isEmpty()) {
                    break;
                }
                continue;
            }

            List<String> roundIssues = new ArrayList<>();
            int keptThisRound = 0;

            for (McqQuestion q : candidates) {
                if (collected.size() >= totalRequested) break;

                List<String> qIssues = qualityValidator.validateSingleQuestion(q, effectiveTopic);
                if (!qIssues.isEmpty()) {
                    roundIssues.addAll(qIssues);
                    continue;
                }

                String key = normalize(q.getQuestionText());
                if (key.isBlank() || !seenQuestions.add(key)) {
                    roundIssues.add("Duplicate question skipped.");
                    continue;
                }

                // Shuffle options so the correct answer isn't always Option A
                Collections.shuffle(q.getOptions());
                collected.add(q);
                keptThisRound++;
            }

            lastIssues = roundIssues;
            logger.info("MCQ round {} (topic='{}', angle='{}'): requested={}, parsed={}, kept={}, total={}/{}",
                    round, effectiveTopic, angle, batchCount, candidates.size(), keptThisRound, collected.size(), totalRequested);
            if (!roundIssues.isEmpty()) {
                logger.warn("MCQ round {} skipped issues: {}", round, String.join(" | ", roundIssues));
            }

            if (keptThisRound == 0) {
                stalledRounds++;
                if (stalledRounds >= MAX_STALLED_ROUNDS && !collected.isEmpty()) {
                    logger.info("Stopping early after {} consecutive zero-progress rounds", stalledRounds);
                    break;
                }
            } else {
                stalledRounds = 0;
            }
        }

        if (collected.isEmpty()) {
            throw new IllegalStateException(
                    "Unable to generate valid MCQs for '" + effectiveTopic + "': "
                            + String.join(" | ", lastIssues)
            );
        }

        logger.info("Generated {} of {} MCQs on '{}' ({}) in {} ms",
                collected.size(), totalRequested, effectiveTopic, difficulty, System.currentTimeMillis() - startAll);

        McqResponse finalResponse = new McqResponse();
        finalResponse.setQuestions(collected);
        return finalResponse;
    }

    private String buildEffectiveTopic(String language, String rawTopic) {
        if (language.isBlank() || "General".equalsIgnoreCase(language)) {
            return rawTopic;
        }
        String lowerTopic = rawTopic.toLowerCase(Locale.ROOT);
        String lowerLang = language.toLowerCase(Locale.ROOT);
        if (lowerTopic.contains(lowerLang)) {
            return rawTopic;
        }
        return language + " - " + rawTopic;
    }

    private String buildLanguageGuard(String effectiveTopic) {
        String lower = effectiveTopic.toLowerCase(Locale.ROOT);
        boolean isJava = lower.matches("(?s).*\\bjava\\b.*") && !lower.contains("javascript");

        if (isJava) {
            return """
                    STRICT LANGUAGE: JAVA ONLY (NOT JavaScript/Python/C++).
                    Use Java syntax only (int[], String[], .length, Arrays.sort(), ArrayList).
                    NO push(), pop(), shift(), unshift(), splice(), console.log, let, const, var, ===, undefined, typeof.
                    """;
        }
        if (lower.contains("javascript")) {
            return """
                    STRICT LANGUAGE: JAVASCRIPT ONLY (NOT Java/Python).
                    NO System.out.println, public static void main, or int[].
                    """;
        }
        if (lower.contains("sql")) {
            return "STRICT SUBJECT: SQL ONLY (queries, clauses, joins, keys, indexes, transactions).\n";
        }
        if (lower.contains("spring")) {
            return "STRICT SUBJECT: SPRING / SPRING BOOT ONLY (beans, DI, annotations, REST, JPA).\n";
        }
        return "STRICT TOPIC: " + effectiveTopic + " ONLY. Do NOT mix other languages.\n";
    }

    private List<McqQuestion> requestBatch(
            String effectiveTopic,
            String language,
            String rawTopic,
            String difficulty,
            int count,
            String subtopicAngle,
            List<McqQuestion> existingQuestions) {

        String languageGuard = buildLanguageGuard(effectiveTopic);

        // Compact schema: ~45% fewer tokens (much faster on CPU) and matches what
        // small local models emit most reliably.
        String systemPrompt = """
                Write accurate multiple-choice questions. Return ONLY valid JSON (no markdown):
                {"questions":[{"questionText":"...","options":["distinct choice 0","distinct choice 1","distinct choice 2","distinct choice 3"],"answerIndex":0,"explanation":"REQUIRED: 1 short sentence explaining why the answer is correct."}]}
                Rules:
                - Every question MUST include all 4 fields: "questionText", "options", "answerIndex", and "explanation".
                - "options" must be an array of EXACTLY 4 DISTINCT strings (no "A." or "Option A:" prefix).
                - "answerIndex" must be 0, 1, 2, or 3 pointing to the ONE factually correct option.
                - Every question must be unique and factually accurate.
                %s""".formatted(languageGuard);

        StringBuilder avoidClause = new StringBuilder();
        if (!existingQuestions.isEmpty()) {
            avoidClause.append("Do NOT repeat these questions:\n");
            for (McqQuestion q : existingQuestions) {
                avoidClause.append("- ").append(q.getQuestionText()).append("\n");
            }
        }

        String userPrompt = """
                Generate %d unique %s MCQs on %s (Difficulty: %s).
                Focus on: %s.
                %sReturn JSON only with %d items in "questions".
                """.formatted(
                count,
                language.isBlank() ? effectiveTopic : language,
                rawTopic,
                difficulty,
                subtopicAngle,
                avoidClause,
                count);

        long start = System.currentTimeMillis();
        String rawResponse = llmClientService.generateJson(systemPrompt, userPrompt);

        logger.info("MCQ AI call (provider={}, topic='{}', requested={}) finished in {} ms",
                llmClientService.isGeminiActive() ? "gemini" : "ollama",
                effectiveTopic, count, System.currentTimeMillis() - start);

        String cleanJson = stripMarkdownFences(rawResponse);
        return parseFlexibleResponse(cleanJson);
    }

    /**
     * Parses BOTH compact schema:
     *   {"questions":[{"questionText":"...","options":["a","b","c","d"],"answerIndex":1,"explanation":"..."}]}
     * AND verbose object schema:
     *   {"questions":[{"questionText":"...","options":[{"optionText":"a","correct":false},...],"explanation":"..."}]}
     */
    private List<McqQuestion> parseFlexibleResponse(String cleanJson) {
        try {
            JsonNode root = objectMapper.readTree(cleanJson);
            JsonNode questionsNode = null;
            if (root.isArray()) {
                questionsNode = root;
            } else if (root.isObject()) {
                for (String key : new String[]{"questions", "mcqs", "items", "data", "results"}) {
                    if (root.has(key) && root.get(key).isArray()) {
                        questionsNode = root.get(key);
                        break;
                    }
                }
                if (questionsNode == null && (root.has("questionText") || root.has("question"))) {
                    questionsNode = objectMapper.createArrayNode().add(root);
                }
            }
            if (questionsNode == null || !questionsNode.isArray()) {
                return List.of();
            }

            List<McqQuestion> result = new ArrayList<>();
            for (JsonNode qNode : questionsNode) {
                if (!qNode.isObject()) continue;

                String qText = firstText(qNode, "questionText", "question", "q");
                String explanation = firstText(qNode, "explanation", "reason");
                JsonNode optionsNode = qNode.get("options");
                if (optionsNode == null || !optionsNode.isArray()) continue;

                List<Option> options = new ArrayList<>();
                boolean hasObjectOptions = false;

                for (JsonNode optNode : optionsNode) {
                    Option opt = new Option();
                    if (optNode.isObject()) {
                        hasObjectOptions = true;
                        opt.setOptionText(firstText(optNode, "optionText", "text", "option"));
                        boolean isCorrect = optNode.path("correct").asBoolean(false)
                                || optNode.path("isCorrect").asBoolean(false);
                        opt.setCorrect(isCorrect);
                    } else if (optNode.isTextual()) {
                        opt.setOptionText(optNode.asText());
                        opt.setCorrect(false);
                    } else {
                        continue;
                    }
                    options.add(opt);
                }

                // For compact string-array options, apply answerIndex / correctIndex
                if (!hasObjectOptions && !options.isEmpty()) {
                    int answerIdx = resolveAnswerIndex(qNode, options);
                    if (answerIdx >= 0 && answerIdx < options.size()) {
                        options.get(answerIdx).setCorrect(true);
                    }
                }

                // If the small local model omitted explanation, provide a clean fallback
                // instead of discarding an otherwise valid question.
                if (explanation == null || explanation.isBlank()) {
                    String correctText = options.stream()
                            .filter(Option::isCorrect)
                            .map(Option::getOptionText)
                            .findFirst()
                            .orElse("");
                    if (!correctText.isBlank()) {
                        explanation = "Correct answer: " + correctText + ". (AI omitted explanation — please review.)";
                    }
                }

                McqQuestion q = new McqQuestion();
                q.setQuestionText(qText);
                q.setOptions(options);
                q.setExplanation(explanation);
                result.add(q);
            }

            return result;
        } catch (Exception e) {
            throw new IllegalStateException("Unable to parse JSON: " + e.getMessage(), e);
        }
    }

    private int resolveAnswerIndex(JsonNode qNode, List<Option> options) {
        for (String key : new String[]{"answerIndex", "correctIndex", "correctOptionIndex", "correct_index"}) {
            if (qNode.has(key) && !qNode.get(key).isNull()) {
                JsonNode val = qNode.get(key);
                if (val.isNumber()) {
                    return val.asInt(-1);
                }
                if (val.isTextual()) {
                    String s = val.asText("").trim().toUpperCase(Locale.ROOT);
                    if (s.matches("[0-3]")) return Integer.parseInt(s);
                    if (s.matches("[A-D]")) return s.charAt(0) - 'A';
                }
            }
        }
        String answerText = firstText(qNode, "answer", "correctAnswer");
        if (!answerText.isBlank()) {
            String target = answerText.trim().toLowerCase(Locale.ROOT);
            for (int i = 0; i < options.size(); i++) {
                String opt = options.get(i).getOptionText() == null
                        ? ""
                        : options.get(i).getOptionText().trim().toLowerCase(Locale.ROOT);
                if (opt.equals(target)) {
                    return i;
                }
            }
        }
        return -1;
    }

    private String firstText(JsonNode node, String... keys) {
        for (String key : keys) {
            if (node.has(key) && !node.get(key).isNull()) {
                return node.get(key).asText("");
            }
        }
        return "";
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

    private String normalize(String text) {
        if (text == null) return "";
        return text.toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9 ]", "")
                .replaceAll("\\s+", " ")
                .trim();
    }
}
