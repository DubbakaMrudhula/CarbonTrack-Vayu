package com.sustainability.recommendation.controller;

import com.sustainability.recommendation.dto.RecommendationsResponse;
import com.sustainability.recommendation.service.RecommendationService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/recommendations")
@PreAuthorize("hasRole('USER')")
public class RecommendationController {

    private final RecommendationService recommendationService;

    public RecommendationController(RecommendationService recommendationService) {
        this.recommendationService = recommendationService;
    }

    @GetMapping
    public ResponseEntity<RecommendationsResponse> getRecommendations(
        @RequestParam(defaultValue = "30") int days
    ) {
        return ResponseEntity.ok(recommendationService.getRecommendations(days));
    }

    @PostMapping("/refresh")
    public ResponseEntity<RecommendationsResponse> refreshRecommendations(
        @RequestParam(defaultValue = "30") int days
    ) {
        return ResponseEntity.ok(recommendationService.refreshRecommendations(days));
    }
}
