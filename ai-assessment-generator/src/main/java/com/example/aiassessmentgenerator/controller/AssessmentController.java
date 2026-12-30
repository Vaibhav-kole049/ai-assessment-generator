package com.example.aiassessmentgenerator.controller;

import java.util.Map;

import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.example.aiassessmentgenerator.dto.McqRequest;
import com.example.aiassessmentgenerator.dto.McqResponse;
import com.example.aiassessmentgenerator.service.AssessmentAIService;
import com.example.aiassessmentgenerator.service.LlmClientService;

@RestController
@RequestMapping("/api/assessments")
@CrossOrigin(origins = "http://localhost:5173")
public class AssessmentController {

    private final AssessmentAIService assessmentAIService;
    private final LlmClientService llmClientService;

    public AssessmentController(
            AssessmentAIService assessmentAIService,
            LlmClientService llmClientService) {
        this.assessmentAIService = assessmentAIService;
        this.llmClientService = llmClientService;
    }

    @PostMapping("/generate-mcq")
    public McqResponse generateMcqs(@RequestBody McqRequest request) {
        return assessmentAIService.generateMcqs(request);
    }

    @GetMapping("/ai-status")
    public Map<String, Object> getAiStatus() {
        return llmClientService.getStatus();
    }
}