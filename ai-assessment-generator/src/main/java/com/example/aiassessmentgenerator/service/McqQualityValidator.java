package com.example.aiassessmentgenerator.service;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

import org.springframework.stereotype.Component;

import com.example.aiassessmentgenerator.dto.McqResponse;
import com.example.aiassessmentgenerator.dto.McqResponse.McqQuestion;
import com.example.aiassessmentgenerator.dto.McqResponse.Option;

@Component
public class McqQualityValidator {

	public List<String> validate(
	        McqResponse response,
	        String topic,
	        int expectedQuestionCount) {
        List<String> issues = new ArrayList<>();

        if (response == null || response.getQuestions() == null) {
            issues.add("MCQ response or question list is null.");
            return issues;
        }

        boolean isJavaTopic = topic != null
                && topic.toLowerCase(Locale.ROOT).matches("(?s).*\\bjava\\b.*")
                && !topic.toLowerCase(Locale.ROOT).contains("javascript");
        boolean isJavaScriptTopic = topic != null
                && topic.toLowerCase(Locale.ROOT).contains("javascript");

        List<McqQuestion> questions = response.getQuestions();

        if (questions.isEmpty()) {
            issues.add("No questions were generated.");
            return issues;
        }

        if (questions.size() != expectedQuestionCount) {
            issues.add("Expected " + expectedQuestionCount
                    + " questions but received " + questions.size() + ".");
        }

        Set<String> seenQuestions = new HashSet<>();
        for (int i = 0; i < questions.size(); i++) {

            int questionNumber = i + 1;
            McqQuestion question = questions.get(i);

            if (question == null) {
                issues.add("Question " + questionNumber + " is null.");
                continue;
            }

            String questionText = safe(question.getQuestionText())
                    .toLowerCase(Locale.ROOT);
            
         // Detect duplicate questions
            String normalizedQuestion = questionText
                    .replaceAll("[^a-z0-9 ]", "")
                    .replaceAll("\\s+", " ")
                    .trim();

            if (!normalizedQuestion.isBlank()
                    && !seenQuestions.add(normalizedQuestion)) {

                issues.add("Question " + questionNumber
                        + " is a duplicate question.");
            }

            String explanation = safe(question.getExplanation())
                    .toLowerCase(Locale.ROOT);

            List<Option> options = question.getOptions();

            if (questionText.isBlank()) {
                issues.add("Question " + questionNumber + " has empty text.");
            } else if (questionText.equals("question text")
                    || questionText.matches(".*\\bquestion\\s+\\d+\\b.*")) {
                issues.add("Question " + questionNumber + " is a placeholder question.");
            }

            if (explanation.isBlank()) {
                issues.add("Question " + questionNumber
                        + " has an empty explanation.");
            } else if (explanation.split("\\s+").length < 4) {
                issues.add("Question " + questionNumber
                        + " has a very short explanation.");
            }
            if (options == null || options.size() != 4) {
                issues.add("Question " + questionNumber
                        + " must contain exactly four options.");
                continue;
            }

            int correctCount = 0;

            Set<String> uniqueOptions = new HashSet<>();
            List<String> optionTexts = new ArrayList<>();

            for (Option option : options) {

                if (option == null) {
                    issues.add("Question " + questionNumber
                            + " contains a null option.");
                    continue;
                }

                String optionText = safe(option.getOptionText())
                        .trim()
                        .toLowerCase(Locale.ROOT);

                if (optionText.isBlank()) {
                    issues.add("Question " + questionNumber
                            + " contains an empty option.");
                    continue;
                }

                optionTexts.add(optionText);

                if (!uniqueOptions.add(optionText)) {
                    issues.add("Question " + questionNumber
                            + " contains duplicate options.");
                }

                if (option.isCorrect()) {
                    correctCount++;
                }
            }

            if (correctCount != 1) {
                issues.add("Question " + questionNumber
                        + " must have exactly one correct option.");
            }
         // Reject placeholder option labels like "Option A"
            for (Option option : options) {
                if (option == null) continue;
                String opt = safe(option.getOptionText()).trim().toLowerCase(Locale.ROOT);
                if (opt.matches("option\\s+[a-d]")) {
                    issues.add("Question " + questionNumber + " contains placeholder option text.");
                    break;
                }
            }
         // JavaScript DOM event validation
            String lowerQuestion = questionText.toLowerCase(Locale.ROOT);

            if (lowerQuestion.contains("addeventlistener")
                    && lowerQuestion.contains(".click()")) {

                boolean clickedOptionExists = options.stream()
                        .anyMatch(option -> option != null
                                && option.isCorrect()
                                && safe(option.getOptionText())
                                        .toLowerCase(Locale.ROOT)
                                        .contains("clicked"));

                if (!clickedOptionExists) {
                    issues.add("Question " + questionNumber
                            + ": A registered click event listener should execute when .click() is called.");
                }
            }

            if (isJavaScriptTopic) {
                String combined = (questionText + " " + String.join(" ", optionTexts) + " " + explanation);
                if (combined.contains("system.out.println") || combined.contains("public static void main")) {
                    issues.add("Question " + questionNumber
                            + ": Contains Java syntax for a JavaScript topic.");
                }
            }

            if (!isJavaTopic) {
                continue;
            }

            // Reject JavaScript / Python / wrong-language leakage in Java questions
            String combinedText = questionText + " " + String.join(" ", optionTexts) + " " + explanation;
            String[] forbiddenJsTokens = {
                    "javascript", "console.log", "array.isarray", "=== ", " !== ",
                    "undefined", ".push(", ".pop(", ".unshift(", ".shift(", ".splice(",
                    "typeof ", "let arr", "const arr", "var arr", "function("
            };
            for (String token : forbiddenJsTokens) {
                if (combinedText.contains(token)) {
                    issues.add("Question " + questionNumber
                            + ": Contains JavaScript syntax ('" + token.trim() + "') instead of Java.");
                    break;
                }
            }
            if (combinedText.contains("def ") && combinedText.contains("python")) {
                issues.add("Question " + questionNumber
                        + ": Contains Python syntax instead of Java.");
            }
            

            String allOptions = String.join(" ", optionTexts);

            // Reject truncated / malformed options (e.g. "Object objArray[] =" or "{10, 20} =")
            for (Option option : options) {
                if (option == null) continue;
                String rawOpt = safe(option.getOptionText()).trim();
                if (rawOpt.endsWith("=") || rawOpt.endsWith(":")) {
                    issues.add("Question " + questionNumber + ": Option text appears truncated ('" + rawOpt + "').");
                    break;
                }
            }

            // Rule 1: Java identifiers cannot start with a digit.
            if (questionText.contains("identifier")
                    && (questionText.contains("start with")
                    || questionText.contains("begin with"))) {

                for (Option option : options) {

                    if (option == null) {
                        continue;
                    }

                    String text = safe(option.getOptionText()).trim();

                    if (text.matches("[0-9].*")) {
                        issues.add("Question " + questionNumber
                                + ": A Java identifier cannot start with a digit.");
                        break;
                    }
                }
            }

            // Rule 2: Default access is package-private.
            if (questionText.contains("access modifier")
                    && (questionText.contains("default")
                    || questionText.contains("no modifier"))) {

                if (allOptions.contains("private")
                        && explanation.contains("package-private")) {

                    boolean privateMarkedCorrect = options.stream()
                            .anyMatch(option -> option != null
                                    && option.isCorrect()
                                    && safe(option.getOptionText())
                                            .toLowerCase(Locale.ROOT)
                                            .contains("private"));

                    if (privateMarkedCorrect) {
                        issues.add("Question " + questionNumber
                                + ": Default access in Java is package-private, not private.");
                    }
                }
            }

            // Rule 3: A constructor is not a method.
            if (questionText.contains("constructor")
                    && questionText.contains("method")
                    && questionText.contains("is a method")) {

                boolean incorrectAnswerMarkedCorrect = options.stream()
                        .anyMatch(option -> option != null
                                && option.isCorrect()
                                && safe(option.getOptionText())
                                        .toLowerCase(Locale.ROOT)
                                        .contains("true"));

                if (incorrectAnswerMarkedCorrect
                        && explanation.contains("constructor is not a method")) {

                    issues.add("Question " + questionNumber
                            + ": A constructor is not a method.");
                }
            }

            // Rule 4: A constructor must use the class name.
            if (questionText.contains("constructor")
                    && questionText.contains("class name")) {

                if (allOptions.contains("void")) {
                    issues.add("Question " + questionNumber
                            + ": A Java constructor must not have a return type.");
                }
            }

            // Rule 5: synchronized is a keyword, not a method.
            if (questionText.contains("synchronization")
                    && questionText.contains("method")) {

                boolean synchronizedMarkedCorrect = options.stream()
                        .anyMatch(option -> option != null
                                && option.isCorrect()
                                && safe(option.getOptionText())
                                        .toLowerCase(Locale.ROOT)
                                        .contains("synchronized()"));

                if (synchronizedMarkedCorrect) {
                    issues.add("Question " + questionNumber
                            + ": synchronized is a Java keyword, not a method.");
                }
            }

            // Rule 6: @Override is an annotation, not a method.
            if (questionText.contains("override")
                    && questionText.contains("superclass")
                    && questionText.contains("method")) {

                boolean invalidOverrideAnswer = options.stream()
                        .anyMatch(option -> option != null
                                && option.isCorrect()
                                && safe(option.getOptionText())
                                        .toLowerCase(Locale.ROOT)
                                        .contains("override()"));

                if (invalidOverrideAnswer
                        || explanation.contains("keyword is 'override()'")) {

                    issues.add("Question " + questionNumber
                            + ": @Override is an annotation, not an Override() method.");
                }
            }
         // Rule 7: Avoid ambiguous class methods terminology in overriding questions.
            if (questionText.contains("overridden")
                    && allOptions.contains("class methods")) {

                issues.add("Question " + questionNumber
                        + ": Avoid the ambiguous term 'class methods' in Java overriding questions. "
                        + "Static methods are hidden, not overridden.");
            }

            // Rule 8: Reject nonexistent Java array methods / C-style fixed array declarations marked correct
            for (Option option : options) {
                if (option == null || !option.isCorrect()) continue;
                String opt = safe(option.getOptionText()).toLowerCase(Locale.ROOT).trim();
                if (opt.matches("^(int|long|double|float|char|byte|short|boolean)\\s+[a-z_][a-z0-9_]*\\s*\\[\\s*\\d+\\s*\\].*")) {
                    issues.add("Question " + questionNumber
                            + ": C-style array size in declaration (e.g. int a[5]) is invalid in Java.");
                    break;
                }
                if (opt.contains(".resize(") || opt.contains(".append(") || opt.matches(".*\\.length\\s*=.*")) {
                    issues.add("Question " + questionNumber
                            + ": Java arrays are fixed-size and do not support resize(), append(), or assigning .length.");
                    break;
                }
            }
        }

        return issues;
    }

    /**
     * Validate a single MCQ question (used to keep valid questions from a batch
     * instead of discarding the entire batch when one question is flawed).
     */
    public List<String> validateSingleQuestion(McqQuestion question, String topic) {
        List<String> issues = new ArrayList<>();
        if (question == null) {
            issues.add("Question is null.");
            return issues;
        }
        McqResponse wrapper = new McqResponse();
        wrapper.setQuestions(List.of(question));
        return validate(wrapper, topic, 1);
    }

    private String safe(String value) {
        return value == null ? "" : value;
    }
}