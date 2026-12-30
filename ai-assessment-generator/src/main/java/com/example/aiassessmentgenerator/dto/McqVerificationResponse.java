package com.example.aiassessmentgenerator.dto;

import java.util.List;

public class McqVerificationResponse {

    private List<VerificationQuestion> questions;

    public List<VerificationQuestion> getQuestions() {
        return questions;
    }

    public void setQuestions(List<VerificationQuestion> questions) {
        this.questions = questions;
    }

    public static class VerificationQuestion {

        private String questionText;

        private List<String> options;

        // PASS or REJECT
        private String status;

        // 1-based index: 1, 2, 3, or 4
        // Use 0 when status is REJECT
        private int correctOptionIndex;

        private String explanation;

        public String getQuestionText() {
            return questionText;
        }

        public void setQuestionText(String questionText) {
            this.questionText = questionText;
        }

        public List<String> getOptions() {
            return options;
        }

        public void setOptions(List<String> options) {
            this.options = options;
        }

        public String getStatus() {
            return status;
        }

        public void setStatus(String status) {
            this.status = status;
        }

        public int getCorrectOptionIndex() {
            return correctOptionIndex;
        }

        public void setCorrectOptionIndex(int correctOptionIndex) {
            this.correctOptionIndex = correctOptionIndex;
        }

        public String getExplanation() {
            return explanation;
        }

        public void setExplanation(String explanation) {
            this.explanation = explanation;
        }
    }
}