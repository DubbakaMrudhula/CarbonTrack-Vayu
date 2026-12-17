package com.sustainability.experience.controller;

import com.sustainability.experience.dto.ExperienceDtos.CreateExperienceRequest;
import com.sustainability.experience.dto.ExperienceDtos.ExperienceResponse;
import com.sustainability.experience.dto.ExperienceDtos.UpdateExperienceStatusRequest;
import com.sustainability.experience.service.ExperienceService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
public class ExperienceController {

    private final ExperienceService experienceService;

    public ExperienceController(ExperienceService experienceService) {
        this.experienceService = experienceService;
    }

    @PostMapping("/api/experiences")
    public ResponseEntity<ExperienceResponse> submitExperience(@Valid @RequestBody CreateExperienceRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(experienceService.submitExperience(request));
    }

    @GetMapping("/api/experiences/mine")
    public ResponseEntity<List<ExperienceResponse>> getMyExperiences() {
        return ResponseEntity.ok(experienceService.getMyExperiences());
    }

    @GetMapping("/api/public/experiences")
    public ResponseEntity<List<ExperienceResponse>> getPublicFeaturedExperiences() {
        return ResponseEntity.ok(experienceService.getPublicFeaturedExperiences());
    }

    @GetMapping("/api/admin/experiences")
    public ResponseEntity<List<ExperienceResponse>> getAllExperiencesForAdmin() {
        return ResponseEntity.ok(experienceService.getAllForAdmin());
    }

    @PatchMapping("/api/admin/experiences/{id}/status")
    public ResponseEntity<ExperienceResponse> updateExperienceStatus(
        @PathVariable Long id,
        @Valid @RequestBody UpdateExperienceStatusRequest request
    ) {
        return ResponseEntity.ok(experienceService.updateStatus(id, request.status()));
    }
}
