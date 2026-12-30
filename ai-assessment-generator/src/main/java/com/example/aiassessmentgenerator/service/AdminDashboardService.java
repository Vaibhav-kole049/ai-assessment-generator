package com.example.aiassessmentgenerator.service;

import org.springframework.stereotype.Service;

import com.example.aiassessmentgenerator.dto.AdminDashboardResponse;
import com.example.aiassessmentgenerator.repository.AppUserRepository;
import com.example.aiassessmentgenerator.repository.AssessmentRepository;

@Service
public class AdminDashboardService {

    private final AppUserRepository appUserRepository;
    private final AssessmentRepository assessmentRepository;

    public AdminDashboardService(
            AppUserRepository appUserRepository,
            AssessmentRepository assessmentRepository) {

        this.appUserRepository = appUserRepository;
        this.assessmentRepository = assessmentRepository;
    }

    public AdminDashboardResponse getDashboardStats() {

        long totalUsers = appUserRepository.count();

        long totalAssessments = assessmentRepository.count();

        long totalMcqAssessments =
                assessmentRepository.countByQuestionType("MCQ");

        long totalCodingAssessments =
                assessmentRepository.countByQuestionType("CODING");

        return new AdminDashboardResponse(
                totalUsers,
                totalAssessments,
                totalMcqAssessments,
                totalCodingAssessments
        );
    }
}