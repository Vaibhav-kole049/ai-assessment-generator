package com.example.aiassessmentgenerator.dto;

import java.time.LocalDateTime;
import java.util.List;

public class AdminAssessmentResponse {

    private Long id;
    private String title;
    private String topic;
    private String difficulty;
    private String questionType;
    private int numberOfQuestions;
    private LocalDateTime createdAt;
    private String userFullName;
    private String userEmail;

    private List<AdminQuestionResponse> questions;

    public AdminAssessmentResponse() {
    }

    public AdminAssessmentResponse(
            Long id,
            String title,
            String topic,
            String difficulty,
            String questionType,
            int numberOfQuestions,
            LocalDateTime createdAt,
            String userFullName,
            String userEmail,
            List<AdminQuestionResponse> questions) {

        this.id = id;
        this.title = title;
        this.topic = topic;
        this.difficulty = difficulty;
        this.questionType = questionType;
        this.numberOfQuestions = numberOfQuestions;
        this.createdAt = createdAt;
        this.userFullName = userFullName;
        this.userEmail = userEmail;
        this.questions = questions;
    }

    public Long getId() {
        return id;
    }

    public String getTitle() {
        return title;
    }

    public String getTopic() {
        return topic;
    }

    public String getDifficulty() {
        return difficulty;
    }

    public String getQuestionType() {
        return questionType;
    }

    public int getNumberOfQuestions() {
        return numberOfQuestions;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public String getUserFullName() {
        return userFullName;
    }

    public String getUserEmail() {
        return userEmail;
    }

    public List<AdminQuestionResponse> getQuestions() {
        return questions;
    }

    // DTO for generated questions
    public static class AdminQuestionResponse {

        private Long id;
        private String questionText;
        private String questionType;
        private String explanation;

        private String title;
        private String problemStatement;
        private String constraints;
        private String inputFormat;
        private String outputFormat;

        private List<AdminOptionResponse> options;
        private List<AdminSampleCaseResponse> sampleCases;

        public AdminQuestionResponse() {
        }

        public AdminQuestionResponse(
                Long id,
                String questionText,
                String questionType,
                String explanation,
                String title,
                String problemStatement,
                String constraints,
                String inputFormat,
                String outputFormat,
                List<AdminOptionResponse> options,
                List<AdminSampleCaseResponse> sampleCases) {

            this.id = id;
            this.questionText = questionText;
            this.questionType = questionType;
            this.explanation = explanation;
            this.title = title;
            this.problemStatement = problemStatement;
            this.constraints = constraints;
            this.inputFormat = inputFormat;
            this.outputFormat = outputFormat;
            this.options = options;
            this.sampleCases = sampleCases;
        }

        public Long getId() {
            return id;
        }

        public String getQuestionText() {
            return questionText;
        }

        public String getQuestionType() {
            return questionType;
        }

        public String getExplanation() {
            return explanation;
        }

        public String getTitle() {
            return title;
        }

        public String getProblemStatement() {
            return problemStatement;
        }

        public String getConstraints() {
            return constraints;
        }

        public String getInputFormat() {
            return inputFormat;
        }

        public String getOutputFormat() {
            return outputFormat;
        }

        public List<AdminOptionResponse> getOptions() {
            return options;
        }

        public List<AdminSampleCaseResponse> getSampleCases() {
            return sampleCases;
        }
    }

    // DTO for MCQ options
    public static class AdminOptionResponse {

        private Long id;
        private String optionText;
        private boolean correct;

        public AdminOptionResponse() {
        }

        public AdminOptionResponse(Long id, String optionText, boolean correct) {
            this.id = id;
            this.optionText = optionText;
            this.correct = correct;
        }

        public Long getId() {
            return id;
        }

        public String getOptionText() {
            return optionText;
        }

        public boolean isCorrect() {
            return correct;
        }
    }

    // DTO for coding sample test cases
    public static class AdminSampleCaseResponse {

        private Long id;
        private String input;
        private String output;

        public AdminSampleCaseResponse() {
        }

        public AdminSampleCaseResponse(Long id, String input, String output) {
            this.id = id;
            this.input = input;
            this.output = output;
        }

        public Long getId() {
            return id;
        }

        public String getInput() {
            return input;
        }

        public String getOutput() {
            return output;
        }
    }
}