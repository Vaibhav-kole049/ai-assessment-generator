package com.example.aiassessmentgenerator.service;

import java.util.List;

import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import com.example.aiassessmentgenerator.dto.UserResponse;
import com.example.aiassessmentgenerator.entity.AppUser;
import com.example.aiassessmentgenerator.exception.UserHasAssessmentsException;
import com.example.aiassessmentgenerator.exception.UserNotFoundException;
import com.example.aiassessmentgenerator.repository.AppUserRepository;
import com.example.aiassessmentgenerator.repository.AssessmentRepository;

@Service
public class AdminUserService {

    private final AppUserRepository appUserRepository;
    private final AssessmentRepository assessmentRepository;

    public AdminUserService(
            AppUserRepository appUserRepository,
            AssessmentRepository assessmentRepository) {

        this.appUserRepository = appUserRepository;
        this.assessmentRepository = assessmentRepository;
    }

    // Get all registered users
    public List<UserResponse> getAllUsers() {

        return appUserRepository.findAll()
                .stream()
                .map(user -> new UserResponse(
                        user.getId(),
                        user.getFullName(),
                        user.getEmail(),
                        user.getRole()
                ))
                .toList();
    }

    // Get user by ID
    public UserResponse getUserById(Long id) {

        AppUser user = appUserRepository.findById(id)
                .orElseThrow(() ->
                        new UserNotFoundException("User not found!"));

        return new UserResponse(
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getRole()
        );
    }

    // Delete user
    public void deleteUser(Long id) {

        AppUser user = appUserRepository.findById(id)
                .orElseThrow(() ->
                        new UserNotFoundException("User not found!"));

        // Get currently logged-in admin email
        String currentAdminEmail = SecurityContextHolder
                .getContext()
                .getAuthentication()
                .getName();

        // Prevent admin from deleting their own account
        if (user.getEmail().equals(currentAdminEmail)) {
            throw new IllegalArgumentException(
                    "You cannot delete your own admin account!");
        }
     // Prevent deletion of the last ADMIN
        if ("ADMIN".equals(user.getRole())) {

            long adminCount = appUserRepository.countByRole("ADMIN");

            if (adminCount <= 1) {
                throw new IllegalArgumentException(
                        "Cannot delete the last admin. At least one ADMIN must exist!");
            }
        }

        // Check whether the user has existing assessments
        long assessmentCount = assessmentRepository.countByUserId(id);

        if (assessmentCount > 0) {
            throw new UserHasAssessmentsException(
                    "Cannot delete user because they have existing assessments!");
        }

        appUserRepository.delete(user);
    }
 // Update user role
    public UserResponse updateUserRole(Long id, String newRole) {

        AppUser user = appUserRepository.findById(id)
                .orElseThrow(() ->
                        new UserNotFoundException("User not found!"));

        // Prevent admin from changing their own role
        String currentAdminEmail = SecurityContextHolder
                .getContext()
                .getAuthentication()
                .getName(); 

        if (user.getEmail().equals(currentAdminEmail)) {
            throw new IllegalArgumentException(
                    "You cannot change your own admin role!");
        }


     // Prevent removing the last ADMIN
        if ("ADMIN".equals(user.getRole()) && "USER".equals(newRole)) {

            long adminCount = appUserRepository.countByRole("ADMIN");

            if (adminCount <= 1) {
                throw new IllegalArgumentException(
                        "Cannot demote the last admin. At least one ADMIN must exist!");
            }
        }

        user.setRole(newRole);
        AppUser updatedUser = appUserRepository.save(user);

        return new UserResponse(
                updatedUser.getId(),
                updatedUser.getFullName(),
                updatedUser.getEmail(),
                updatedUser.getRole()
        );
    }
}