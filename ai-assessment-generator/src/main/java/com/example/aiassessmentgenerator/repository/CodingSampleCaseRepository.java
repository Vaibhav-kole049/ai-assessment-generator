package com.example.aiassessmentgenerator.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.example.aiassessmentgenerator.entity.CodingSampleCase;

public interface CodingSampleCaseRepository
        extends JpaRepository<CodingSampleCase, Long> {

}