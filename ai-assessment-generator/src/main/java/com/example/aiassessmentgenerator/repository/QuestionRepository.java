package com.example.aiassessmentgenerator.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.example.aiassessmentgenerator.entity.Question;

public interface QuestionRepository extends JpaRepository<Question, Long> {

}