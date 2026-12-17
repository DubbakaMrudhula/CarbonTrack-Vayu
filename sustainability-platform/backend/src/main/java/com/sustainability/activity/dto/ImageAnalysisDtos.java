package com.sustainability.activity.dto;

import com.sustainability.emission.entity.ActivityCategory;
import jakarta.validation.constraints.NotBlank;

import java.math.BigDecimal;
import java.time.LocalDate;

public final class ImageAnalysisDtos {

    private ImageAnalysisDtos() {}

    public record AnalyzeImageJsonRequest(
        @NotBlank(message = "Image data is required")
        String imageBase64,
        String mimeType,
        boolean autoLog,
        LocalDate logDate
    ) {}

    public record ImageActivityAnalysisResponse(
        boolean matched,
        boolean logged,
        Long loggedActivityId,
        String detectedItem,
        String confidence,
        String reasoning,
        ActivityCategory category,
        String activityType,
        String displayName,
        BigDecimal quantity,
        String unit,
        BigDecimal factorKgCo2e,
        String sourceName,
        String sourceYear,
        BigDecimal estimatedEmissionKgCo2e,
        BigDecimal geminiSuggestedFactorKgCo2e,
        String warningMessage
    ) {}
}
