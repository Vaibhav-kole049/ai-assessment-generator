package com.example.aiassessmentgenerator.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.example.aiassessmentgenerator.entity.Assessment;

public interface AssessmentRepository
        extends JpaRepository<Assessment, Long> {

    // Count assessments by question type
    long countByQuestionType(String questionType);

    // Find all assessments created by a particular user
    List<Assessment> findByUserId(Long userId);

    // Find a particular assessment belonging to a particular user
    Optional<Assessment> findByIdAndUserId(Long id, Long userId);

    // Count assessments belonging to a particular user
    long countByUserId(Long userId);
}