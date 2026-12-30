package com.example.aiassessmentgenerator.dto;

public class AdminDashboardResponse {

    private long totalUsers;
    private long totalAssessments;
    private long totalMcqAssessments;
    private long totalCodingAssessments;

    public AdminDashboardResponse() {
    }

    public AdminDashboardResponse(long totalUsers,
                                  long totalAssessments,
                                  long totalMcqAssessments,
                                  long totalCodingAssessments) {
        this.totalUsers = totalUsers;
        this.totalAssessments = totalAssessments;
        this.totalMcqAssessments = totalMcqAssessments;
        this.totalCodingAssessments = totalCodingAssessments;
    }

    public long getTotalUsers() {
        return totalUsers;
    }

    public void setTotalUsers(long totalUsers) {
        this.totalUsers = totalUsers;
    }

    public long getTotalAssessments() {
        return totalAssessments;
    }

    public void setTotalAssessments(long totalAssessments) {
        this.totalAssessments = totalAssessments;
    }

    public long getTotalMcqAssessments() {
        return totalMcqAssessments;
    }

    public void setTotalMcqAssessments(long totalMcqAssessments) {
        this.totalMcqAssessments = totalMcqAssessments;
    }

    public long getTotalCodingAssessments() {
        return totalCodingAssessments;
    }

    public void setTotalCodingAssessments(long totalCodingAssessments) {
        this.totalCodingAssessments = totalCodingAssessments;
    }
}