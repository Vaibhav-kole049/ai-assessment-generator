package com.example.aiassessmentgenerator.service;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;

import org.junit.jupiter.api.Test;

import com.example.aiassessmentgenerator.dto.McqResponse;
import com.example.aiassessmentgenerator.dto.McqResponse.McqQuestion;
import com.example.aiassessmentgenerator.dto.McqResponse.Option;

class McqQualityValidatorTest {

    private final McqQualityValidator validator = new McqQualityValidator();

    private Option opt(String text, boolean correct) {
        Option option = new Option();
        option.setOptionText(text);
        option.setCorrect(correct);
        return option;
    }

    private McqQuestion validJavaArrayQuestion() {
        McqQuestion q = new McqQuestion();
        q.setQuestionText("Which property returns the number of elements in a Java array?");
        q.setOptions(List.of(
                opt("arr.length", true),
                opt("arr.size()", false),
                opt("arr.count()", false),
                opt("arr.len()", false)
        ));
        q.setExplanation("In Java, arrays expose a final length field that stores the element count.");
        return q;
    }

    @Test
    void acceptsValidJavaMcq() {
        List<String> issues = validator.validateSingleQuestion(
                validJavaArrayQuestion(), "Java - Arrays");
        assertTrue(issues.isEmpty(), () -> "Expected no issues, got: " + issues);
    }

    @Test
    void rejectsDuplicateOptions() {
        McqQuestion q = validJavaArrayQuestion();
        q.setOptions(List.of(
                opt("arr.length", true),
                opt("arr.length", false),
                opt("arr.count()", false),
                opt("arr.len()", false)
        ));
        List<String> issues = validator.validateSingleQuestion(q, "Java - Arrays");
        assertTrue(issues.stream().anyMatch(i -> i.toLowerCase().contains("duplicate options")));
    }

    @Test
    void rejectsWrongCorrectAnswerCount() {
        McqQuestion q = validJavaArrayQuestion();
        q.setOptions(List.of(
                opt("arr.length", true),
                opt("arr.size()", true),
                opt("arr.count()", false),
                opt("arr.len()", false)
        ));
        List<String> issues = validator.validateSingleQuestion(q, "Java - Arrays");
        assertTrue(issues.stream().anyMatch(i -> i.toLowerCase().contains("exactly one correct")));
    }

    @Test
    void rejectsJavaScriptLeakInJavaTopic() {
        McqQuestion q = new McqQuestion();
        q.setQuestionText("Which method adds an element to the end of an array?");
        q.setOptions(List.of(
                opt("arr.push(x)", true),
                opt("arr.add(x)", false),
                opt("arr.insert(x)", false),
                opt("arr.put(x)", false)
        ));
        q.setExplanation("The push() method appends an item to the end of an array.");
        List<String> issues = validator.validateSingleQuestion(q, "Java - Arrays");
        assertTrue(issues.stream().anyMatch(i -> i.contains("JavaScript syntax")));
    }

    @Test
    void rejectsTruncatedOptionEndingInEquals() {
        McqQuestion q = new McqQuestion();
        q.setQuestionText("Which statement declares an object array in Java?");
        q.setOptions(List.of(
                opt("Object objArray[] =", true),
                opt("String str;", false),
                opt("int x = 5;", false),
                opt("double d = 1.0;", false)
        ));
        q.setExplanation("Object arrays store references to objects in Java.");
        List<String> issues = validator.validateSingleQuestion(q, "Java - Arrays");
        assertTrue(issues.stream().anyMatch(i -> i.toLowerCase().contains("truncated")));
    }

    @Test
    void rejectsCStyleJavaArrayDeclarationMarkedCorrect() {
        McqQuestion q = new McqQuestion();
        q.setQuestionText("Which statement correctly defines an integer array in Java?");
        q.setOptions(List.of(
                opt("int a[5];", true),
                opt("String s = 10;", false),
                opt("char c = 'ab';", false),
                opt("boolean b = 2;", false)
        ));
        q.setExplanation("This declares a fixed-size array of five integers.");
        List<String> issues = validator.validateSingleQuestion(q, "Java - Arrays");
        assertTrue(issues.stream().anyMatch(i -> i.contains("C-style array size")));
    }

    @Test
    void rejectsNonexistentJavaArrayResizeOrAppendMethods() {
        McqQuestion q = new McqQuestion();
        q.setQuestionText("How can you resize a Java array dynamically?");
        q.setOptions(List.of(
                opt("arr.resize(10);", true),
                opt("Arrays.fill(arr, 0);", false),
                opt("arr.clone();", false),
                opt("arr.clear();", false)
        ));
        q.setExplanation("Calling resize changes the capacity of an array dynamically.");
        List<String> issues = validator.validateSingleQuestion(q, "Java - Arrays");
        assertTrue(issues.stream().anyMatch(i -> i.contains("fixed-size")));
    }

    @Test
    void rejectsDuplicateQuestionsInBatch() {
        McqResponse response = new McqResponse();
        response.setQuestions(List.of(
                validJavaArrayQuestion(),
                validJavaArrayQuestion()
        ));
        List<String> issues = validator.validate(response, "Java - Arrays", 2);
        assertFalse(issues.isEmpty());
        assertTrue(issues.stream().anyMatch(i -> i.toLowerCase().contains("duplicate question")));
    }

    @Test
    void rejectsPlaceholderQuestionTextAndOptions() {
        McqQuestion q = new McqQuestion();
        q.setQuestionText("Question text");
        q.setOptions(List.of(
                opt("Option A", true),
                opt("Option B", false),
                opt("Option C", false),
                opt("Option D", false)
        ));
        q.setExplanation("This is a placeholder explanation for testing.");
        List<String> issues = validator.validateSingleQuestion(q, "Java - OOPs");
        assertTrue(issues.stream().anyMatch(i -> i.toLowerCase().contains("placeholder")));
    }
}
