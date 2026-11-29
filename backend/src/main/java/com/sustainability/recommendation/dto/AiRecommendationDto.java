package com.sustainability.recommendation.dto;

import java.io.Serializable;
import java.math.BigDecimal;

public record AiRecommendationDto(
    String title,
    String category,
    String activityType,
    String advice,
    BigDecimal estimatedSavingKgCo2e,
    String difficulty
) implements Serializable {}
