package com.sustainability.recommendation.dto;

public record RecommendationTipDto(
    Long id,
    String title,
    String body,
    String comparisonNote,
    PotentialSavingDto potentialSaving
) {}

