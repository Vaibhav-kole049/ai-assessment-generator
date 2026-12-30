package com.example.aiassessmentgenerator.controller;

import jakarta.validation.Valid;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.example.aiassessmentgenerator.dto.ChangePasswordRequest;
import com.example.aiassessmentgenerator.dto.UpdateProfileRequest;
import com.example.aiassessmentgenerator.dto.UserProfileResponse;
import com.example.aiassessmentgenerator.service.ProfileService;

@RestController
@RequestMapping("/api/profile")
@CrossOrigin(origins = "http://localhost:5173")
public class ProfileController {

    private final ProfileService profileService;

    public ProfileController(ProfileService profileService) {
        this.profileService = profileService;
    }

    // Get logged-in user's profile
    @GetMapping
    public ResponseEntity<UserProfileResponse> getProfile() {

        return ResponseEntity.ok(profileService.getProfile());
    }

    // Update profile
    @PutMapping("/update")
    public ResponseEntity<UserProfileResponse> updateProfile(
            @Valid @RequestBody UpdateProfileRequest request) {

        return ResponseEntity.ok(
                profileService.updateProfile(request));
    }

    // Change password
    @PutMapping("/change-password")
    public ResponseEntity<String> changePassword(
            @Valid @RequestBody ChangePasswordRequest request) {

        return ResponseEntity.ok(
                profileService.changePassword(request));
    }
}