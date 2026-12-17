package com.sustainability.experience.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.Instant;

public final class ExperienceDtos {

    private ExperienceDtos() {
    }

    public record CreateExperienceRequest(
        @NotBlank(message = "Headline is required")
        @Size(max = 140, message = "Headline must be at most 140 characters")
        String headline,

        @NotBlank(message = "Story is required")
        @Size(max = 1200, message = "Story must be at most 1200 characters")
        String story,

        @Min(value = 1, message = "Rating must be between 1 and 5")
        @Max(value = 5, message = "Rating must be between 1 and 5")
        Integer rating,

        @Size(max = 80, message = "Role must be at most 80 characters")
        String authorRole,

        @Size(max = 140, message = "Impact highlight must be at most 140 characters")
        String impactHighlight
    ) {
    }

    public record UpdateExperienceStatusRequest(
        @NotBlank(message = "Status is required")
        String status
    ) {
    }

    public record ExperienceResponse(
        Long id,
        String authorName,
        String authorRole,
        String headline,
        String story,
        Integer rating,
        String impactHighlight,
        String status,
        Instant createdAt
    ) {
    }
}
