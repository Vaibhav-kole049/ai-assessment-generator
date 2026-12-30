package com.example.aiassessmentgenerator.dto;

import java.util.List;

public class McqResponse {

    private List<McqQuestion> questions;

    public List<McqQuestion> getQuestions() {
        return questions;
    }

    public void setQuestions(List<McqQuestion> questions) {
        this.questions = questions;
    }

    public static class McqQuestion {

        private String questionText;
        private List<Option> options;
        private String explanation;

        public String getQuestionText() {
            return questionText;
        }

        public void setQuestionText(String questionText) {
            this.questionText = questionText;
        }

        public List<Option> getOptions() {
            return options;
        }

        public void setOptions(List<Option> options) {
            this.options = options;
        }

        public String getExplanation() {
            return explanation;
        }

        public void setExplanation(String explanation) {
            this.explanation = explanation;
        }
    }

    public static class Option {

        private String optionText;
        private boolean correct;

        public String getOptionText() {
            return optionText;
        }

        public void setOptionText(String optionText) {
            this.optionText = optionText;
        }

        public boolean isCorrect() {
            return correct;
        }

        public void setCorrect(boolean correct) {
            this.correct = correct;
        }
    }
}