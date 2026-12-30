package com.example.aiassessmentgenerator.controller;

import java.util.List;
import java.util.Map;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.example.aiassessmentgenerator.entity.Assessment;
import com.example.aiassessmentgenerator.service.AssessmentService;

@RestController
@RequestMapping("/api/assessments")
@CrossOrigin(origins = "http://localhost:5173")
public class AssessmentManagementController {

    private final AssessmentService assessmentService;

    public AssessmentManagementController(
            AssessmentService assessmentService) {

        this.assessmentService = assessmentService;
    }

    // Save Assessment
    @PostMapping("/save")
    public ResponseEntity<Map<String, Object>> saveAssessment(
            @Valid @RequestBody Assessment assessment) {

        Long id = assessmentService.createAssessment(assessment);

        Map<String, Object> response = Map.of(
                "message", "Assessment saved successfully",
                "assessmentId", id
        );

        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    // Get Assessment by ID
    @GetMapping("/{id}")
    public ResponseEntity<Assessment> getAssessment(
            @PathVariable Long id) {

        Assessment assessment =
                assessmentService.getAssessmentById(id);

        return ResponseEntity.ok(assessment);
    }

    // Get All Assessments
    @GetMapping
    public ResponseEntity<List<Assessment>> getAllAssessments() {

        return ResponseEntity.ok(
                assessmentService.getAllAssessments()
        );
    }

    // Update Assessment
    @PutMapping("/{id}")
    public ResponseEntity<Assessment> updateAssessment(
            @PathVariable Long id,
            @Valid @RequestBody Assessment assessment) {

        Assessment updatedAssessment =
                assessmentService.updateAssessment(id, assessment);

        return ResponseEntity.ok(updatedAssessment);
    }

    // Delete Assessment
    @DeleteMapping("/{id}")
    public ResponseEntity<Map<String, Object>> deleteAssessment(
            @PathVariable Long id) {

        assessmentService.deleteAssessment(id);

        Map<String, Object> response = Map.of(
                "message", "Assessment deleted successfully",
                "assessmentId", id
        );

        return ResponseEntity.ok(response);
    }

    // Dashboard Statistics
    @GetMapping("/stats/summary")
    public ResponseEntity<Map<String, Long>> getDashboardStats() {

        return ResponseEntity.ok(
                assessmentService.getDashboardStats()
        );
    }
}