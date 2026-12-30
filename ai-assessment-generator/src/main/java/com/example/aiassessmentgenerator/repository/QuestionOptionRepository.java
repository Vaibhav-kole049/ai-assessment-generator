package com.example.aiassessmentgenerator.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.example.aiassessmentgenerator.entity.QuestionOption;

public interface QuestionOptionRepository
        extends JpaRepository<QuestionOption, Long> {

}