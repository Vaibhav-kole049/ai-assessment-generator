package com.example.aiassessmentgenerator.service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.aiassessmentgenerator.entity.AppUser;
import com.example.aiassessmentgenerator.entity.Assessment;
import com.example.aiassessmentgenerator.entity.Question;
import com.example.aiassessmentgenerator.entity.QuestionOption;
import com.example.aiassessmentgenerator.entity.CodingSampleCase;

import com.example.aiassessmentgenerator.repository.AppUserRepository;
import com.example.aiassessmentgenerator.repository.AssessmentRepository;
import com.example.aiassessmentgenerator.repository.QuestionRepository;
import com.example.aiassessmentgenerator.exception.AssessmentNotFoundException;

@Service
public class AssessmentService {

    private final AssessmentRepository assessmentRepository;
    private final QuestionRepository questionRepository;
    private final AppUserRepository appUserRepository;

    public AssessmentService(
            AssessmentRepository assessmentRepository,
            QuestionRepository questionRepository,
            AppUserRepository appUserRepository) {

        this.assessmentRepository = assessmentRepository;
        this.questionRepository = questionRepository;
        this.appUserRepository = appUserRepository;
    }

    // Get currently logged-in user
    private AppUser getCurrentUser() {

        Authentication authentication =
                SecurityContextHolder.getContext().getAuthentication();

        if (authentication == null ||
                !authentication.isAuthenticated() ||
                authentication.getPrincipal().equals("anonymousUser")) {

            throw new IllegalStateException("User is not authenticated");
        }

        String email = authentication.getName();

        return appUserRepository.findByEmail(email)
                .orElseThrow(() ->
                        new IllegalStateException("User not found"));
    }

    // Create Assessment
    @Transactional
    public Long createAssessment(Assessment assessment) {

        AppUser currentUser = getCurrentUser();

        // Associate assessment with logged-in user
        assessment.setUser(currentUser);

        if (assessment.getCreatedAt() == null) {
            assessment.setCreatedAt(LocalDateTime.now());
        }

        if (assessment.getQuestions() != null) {

            for (Question question : assessment.getQuestions()) {

                question.setAssessment(assessment);

                if (question.getOptions() != null) {

                    for (QuestionOption option : question.getOptions()) {
                        option.setQuestion(question);
                    }
                }

                if (question.getSampleCases() != null) {

                    for (CodingSampleCase sample : question.getSampleCases()) {
                        sample.setQuestion(question);
                    }
                }
            }
        }

        Assessment savedAssessment =
                assessmentRepository.save(assessment);

        return savedAssessment.getId();
    }

    // Get Assessment by ID - Current User Only
    @Transactional(readOnly = true)
    public Assessment getAssessmentById(Long id) {

        AppUser currentUser = getCurrentUser();

        Assessment assessment =
                assessmentRepository
                        .findByIdAndUserId(id, currentUser.getId())
                        .orElseThrow(() ->
                                new AssessmentNotFoundException("Assessment not found!"));

        if (assessment != null) {

            assessment.getQuestions().size();

            for (Question question : assessment.getQuestions()) {

                question.getOptions().size();

                question.getSampleCases().size();
            }
        }

        return assessment;
    }

    // Get All Assessments - Current User Only
    @Transactional(readOnly = true)
    public List<Assessment> getAllAssessments() {

        AppUser currentUser = getCurrentUser();

        List<Assessment> assessments =
                assessmentRepository.findByUserId(currentUser.getId());

        for (Assessment assessment : assessments) {

            assessment.getQuestions().size();

            for (Question question : assessment.getQuestions()) {

                question.getOptions().size();

                question.getSampleCases().size();
            }
        }

        return assessments;
    }

    // Update Assessment - Current User Only
    @Transactional
    public Assessment updateAssessment(
            Long id, Assessment updatedAssessment) {

        AppUser currentUser = getCurrentUser();

        Assessment existingAssessment =
                assessmentRepository
                        .findByIdAndUserId(id, currentUser.getId())
                        .orElseThrow(() ->
                                new AssessmentNotFoundException("Assessment not found!"));
        existingAssessment.setTitle(updatedAssessment.getTitle());
        existingAssessment.setTopic(updatedAssessment.getTopic());
        existingAssessment.setDifficulty(updatedAssessment.getDifficulty());
        existingAssessment.setQuestionType(updatedAssessment.getQuestionType());

        existingAssessment.setNumberOfQuestions(
                updatedAssessment.getNumberOfQuestions()
        );

        existingAssessment.getQuestions().clear();

        if (updatedAssessment.getQuestions() != null) {

            for (Question question : updatedAssessment.getQuestions()) {

                question.setId(null);
                question.setAssessment(existingAssessment);

                if (question.getOptions() != null) {

                    for (QuestionOption option : question.getOptions()) {
                        option.setId(null);
                        option.setQuestion(question);
                    }
                }

                if (question.getSampleCases() != null) {

                    for (CodingSampleCase sample : question.getSampleCases()) {
                        sample.setId(null);
                        sample.setQuestion(question);
                    }
                }

                existingAssessment.getQuestions().add(question);
            }
        }

        return assessmentRepository.save(existingAssessment);
    }

    // Delete Assessment - Current User Only
    @Transactional
    public boolean deleteAssessment(Long id) {

        AppUser currentUser = getCurrentUser();

        Assessment assessment =
                assessmentRepository
                        .findByIdAndUserId(id, currentUser.getId())
                        .orElseThrow(() ->
                                new AssessmentNotFoundException("Assessment not found!"));

        assessmentRepository.delete(assessment);

        return true;
    }

    // Dashboard Statistics - Current User Only
    @Transactional(readOnly = true)
    public Map<String, Long> getDashboardStats() {

        AppUser currentUser = getCurrentUser();

        List<Assessment> assessments =
                assessmentRepository.findByUserId(currentUser.getId());

        long totalAssessments = assessments.size();

        long totalQuestions = 0;
        long mcqAssessments = 0;
        long codingAssessments = 0;

        for (Assessment assessment : assessments) {

            totalQuestions += assessment.getQuestions().size();

            if ("MCQ".equalsIgnoreCase(assessment.getQuestionType())) {
                mcqAssessments++;
            }

            if ("CODING".equalsIgnoreCase(assessment.getQuestionType())) {
                codingAssessments++;
            }
        }

        return Map.of(
                "totalAssessments", totalAssessments,
                "totalQuestions", totalQuestions,
                "mcqAssessments", mcqAssessments,
                "codingAssessments", codingAssessments
        );
    }
}