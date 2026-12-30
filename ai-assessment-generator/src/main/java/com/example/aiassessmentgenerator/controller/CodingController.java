package com.example.aiassessmentgenerator.controller;

import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.example.aiassessmentgenerator.dto.CodingRequest;
import com.example.aiassessmentgenerator.dto.CodingResponse;
import com.example.aiassessmentgenerator.service.CodingAIService;

@RestController
@RequestMapping("/api/assessments")
@CrossOrigin(origins = "http://localhost:5173")
public class CodingController {

    private final CodingAIService codingAIService;

    public CodingController(CodingAIService codingAIService) {
        this.codingAIService = codingAIService;
    }

    @PostMapping("/generate-coding")
    public CodingResponse generateCodingQuestions(
            @RequestBody CodingRequest request) {

        return codingAIService.generateCodingQuestions(request);
    }
}