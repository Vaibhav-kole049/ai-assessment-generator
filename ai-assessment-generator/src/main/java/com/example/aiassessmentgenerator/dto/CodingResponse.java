package com.example.aiassessmentgenerator.dto;

import java.util.List;

public class CodingResponse {

    private List<CodingQuestion> questions;

    public List<CodingQuestion> getQuestions() {
        return questions;
    }

    public void setQuestions(List<CodingQuestion> questions) {
        this.questions = questions;
    }

    public static class CodingQuestion {

        private String title;
        private String problemStatement;
        private String constraints;
        private String inputFormat;
        private String outputFormat;
        private List<SampleCase> sampleCases;
        private String explanation;

        public String getTitle() {
            return title;
        }

        public void setTitle(String title) {
            this.title = title;
        }

        public String getProblemStatement() {
            return problemStatement;
        }

        public void setProblemStatement(String problemStatement) {
            this.problemStatement = problemStatement;
        }

        public String getConstraints() {
            return constraints;
        }

        public void setConstraints(String constraints) {
            this.constraints = constraints;
        }

        public String getInputFormat() {
            return inputFormat;
        }

        public void setInputFormat(String inputFormat) {
            this.inputFormat = inputFormat;
        }

        public String getOutputFormat() {
            return outputFormat;
        }

        public void setOutputFormat(String outputFormat) {
            this.outputFormat = outputFormat;
        }

        public List<SampleCase> getSampleCases() {
            return sampleCases;
        }

        public void setSampleCases(List<SampleCase> sampleCases) {
            this.sampleCases = sampleCases;
        }

        public String getExplanation() {
            return explanation;
        }

        public void setExplanation(String explanation) {
            this.explanation = explanation;
        }
    }

    public static class SampleCase {

        private String input;
        private String output;

        public String getInput() {
            return input;
        }

        public void setInput(String input) {
            this.input = input;
        }

        public String getOutput() {
            return output;
        }

        public void setOutput(String output) {
            this.output = output;
        }
    }
}