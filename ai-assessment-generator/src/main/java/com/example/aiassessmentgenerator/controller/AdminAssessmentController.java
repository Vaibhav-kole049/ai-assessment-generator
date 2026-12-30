package com.example.aiassessmentgenerator.controller;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.example.aiassessmentgenerator.dto.AdminAssessmentResponse;
import com.example.aiassessmentgenerator.service.AdminAssessmentService;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.http.ResponseEntity;

@RestController
@RequestMapping("/api/admin/assessments")
public class AdminAssessmentController {

    private final AdminAssessmentService adminAssessmentService;

    public AdminAssessmentController(
            AdminAssessmentService adminAssessmentService) {
        this.adminAssessmentService = adminAssessmentService;
    }

    @GetMapping
    public List<AdminAssessmentResponse> getAllAssessments() {
        return adminAssessmentService.getAllAssessments();
    }
    @DeleteMapping("/{id}")
    public ResponseEntity<String> deleteAssessment(@PathVariable Long id) {

        adminAssessmentService.deleteAssessment(id);

        return ResponseEntity.ok("Assessment deleted successfully!");
    }
}