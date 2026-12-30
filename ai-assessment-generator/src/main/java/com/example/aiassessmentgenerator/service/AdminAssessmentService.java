package com.example.aiassessmentgenerator.service;

import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.aiassessmentgenerator.dto.AdminAssessmentResponse;
import com.example.aiassessmentgenerator.dto.AdminAssessmentResponse.AdminQuestionResponse;
import com.example.aiassessmentgenerator.dto.AdminAssessmentResponse.AdminOptionResponse;
import com.example.aiassessmentgenerator.dto.AdminAssessmentResponse.AdminSampleCaseResponse;

import com.example.aiassessmentgenerator.entity.Assessment;
import com.example.aiassessmentgenerator.entity.Question;
import com.example.aiassessmentgenerator.entity.QuestionOption;
import com.example.aiassessmentgenerator.entity.CodingSampleCase;

import com.example.aiassessmentgenerator.repository.AssessmentRepository;
import com.example.aiassessmentgenerator.exception.AssessmentNotFoundException;

@Service
public class AdminAssessmentService {

    private final AssessmentRepository assessmentRepository;

    public AdminAssessmentService(AssessmentRepository assessmentRepository) {
        this.assessmentRepository = assessmentRepository;
    }

    @Transactional(readOnly = true)
    public List<AdminAssessmentResponse> getAllAssessments() {

        List<Assessment> assessments = assessmentRepository.findAll();

        return assessments.stream().map(assessment -> {

            String userFullName = null;
            String userEmail = null;

            if (assessment.getUser() != null) {
                userFullName = assessment.getUser().getFullName();
                userEmail = assessment.getUser().getEmail();
            }

            List<AdminQuestionResponse> questions =
                    assessment.getQuestions().stream().map(question -> {

                List<AdminOptionResponse> options =
                        question.getOptions().stream().map(option ->
                            new AdminOptionResponse(
                                option.getId(),
                                option.getOptionText(),
                                option.isCorrect()
                            )
                        ).toList();

                List<AdminSampleCaseResponse> sampleCases =
                        question.getSampleCases().stream().map(sampleCase ->
                            new AdminSampleCaseResponse(
                                sampleCase.getId(),
                                sampleCase.getInput(),
                                sampleCase.getOutput()
                            )
                        ).toList();

                return new AdminQuestionResponse(
                        question.getId(),
                        question.getQuestionText(),
                        question.getQuestionType(),
                        question.getExplanation(),
                        question.getTitle(),
                        question.getProblemStatement(),
                        question.getConstraints(),
                        question.getInputFormat(),
                        question.getOutputFormat(),
                        options,
                        sampleCases
                );

            }).toList();

            return new AdminAssessmentResponse(
                    assessment.getId(),
                    assessment.getTitle(),
                    assessment.getTopic(),
                    assessment.getDifficulty(),
                    assessment.getQuestionType(),
                    assessment.getNumberOfQuestions(),
                    assessment.getCreatedAt(),
                    userFullName,
                    userEmail,
                    questions
            );

        }).toList();
    }

    public void deleteAssessment(Long id) {

        Assessment assessment = assessmentRepository.findById(id)
                .orElseThrow(() ->
                    new AssessmentNotFoundException("Assessment not found!")
                );

        assessmentRepository.delete(assessment);
    }
}