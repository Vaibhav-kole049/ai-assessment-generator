package com.example.aiassessmentgenerator.service;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.aiassessmentgenerator.dto.ChangePasswordRequest;
import com.example.aiassessmentgenerator.dto.UpdateProfileRequest;
import com.example.aiassessmentgenerator.dto.UserProfileResponse;
import com.example.aiassessmentgenerator.entity.AppUser;
import com.example.aiassessmentgenerator.repository.AppUserRepository;

@Service
public class ProfileService {

    private final AppUserRepository appUserRepository;
    private final PasswordEncoder passwordEncoder;

    public ProfileService(
            AppUserRepository appUserRepository,
            PasswordEncoder passwordEncoder) {

        this.appUserRepository = appUserRepository;
        this.passwordEncoder = passwordEncoder;
    }

    private AppUser getCurrentUser() {

        Authentication authentication =
                SecurityContextHolder.getContext().getAuthentication();

        if (authentication == null ||
                !authentication.isAuthenticated() ||
                "anonymousUser".equals(authentication.getPrincipal())) {

            throw new IllegalStateException("User is not authenticated");
        }

        return appUserRepository.findByEmail(authentication.getName())
                .orElseThrow(() ->
                        new IllegalStateException("User not found"));
    }

    // Get logged-in user's profile
    @Transactional(readOnly = true)
    public UserProfileResponse getProfile() {

        AppUser user = getCurrentUser();

        return new UserProfileResponse(
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getRole()
        );
    }

    // Update full name
    @Transactional
    public UserProfileResponse updateProfile(UpdateProfileRequest request) {

        AppUser user = getCurrentUser();

        user.setFullName(request.getFullName().trim());

        AppUser updatedUser = appUserRepository.save(user);

        return new UserProfileResponse(
                updatedUser.getId(),
                updatedUser.getFullName(),
                updatedUser.getEmail(),
                updatedUser.getRole()
        );
    }

    // Change password
    @Transactional
    public String changePassword(ChangePasswordRequest request) {

        AppUser user = getCurrentUser();

        if (!passwordEncoder.matches(
                request.getCurrentPassword(),
                user.getPassword())) {

            throw new IllegalArgumentException("Current password is incorrect");
        }

        if (passwordEncoder.matches(
                request.getNewPassword(),
                user.getPassword())) {

            throw new IllegalArgumentException(
                    "New password must be different from current password");
        }

        user.setPassword(
                passwordEncoder.encode(request.getNewPassword()));

        appUserRepository.save(user);

        return "Password changed successfully";
    }
}