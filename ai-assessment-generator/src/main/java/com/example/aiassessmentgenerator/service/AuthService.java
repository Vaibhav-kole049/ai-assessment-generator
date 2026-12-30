package com.example.aiassessmentgenerator.service;

import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import com.example.aiassessmentgenerator.entity.AppUser;
import com.example.aiassessmentgenerator.repository.AppUserRepository;
import com.example.aiassessmentgenerator.security.JwtService;
import com.example.aiassessmentgenerator.exception.EmailAlreadyExistsException;
@Service
public class AuthService {

    private final AppUserRepository appUserRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(
            AppUserRepository appUserRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService) {

        this.appUserRepository = appUserRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    public String registerUser(
            String fullName,
            String email,
            String password) {

    	if (appUserRepository.existsByEmail(email)) {

    	    throw new EmailAlreadyExistsException("Email is already registered!");

    	}

        AppUser user = new AppUser();

        user.setFullName(fullName);
        user.setEmail(email);
        user.setPassword(passwordEncoder.encode(password));
        user.setRole("USER");

        appUserRepository.save(user);

        return "User registered successfully!";
    }

    public String loginUser(String email, String password) {

        AppUser user = appUserRepository.findByEmail(email)
                .orElseThrow(() ->
                        new BadCredentialsException("Invalid email or password"));

        if (!passwordEncoder.matches(password, user.getPassword())) {
            throw new BadCredentialsException("Invalid email or password");
        }

        return jwtService.generateToken(user.getEmail());
    }
}