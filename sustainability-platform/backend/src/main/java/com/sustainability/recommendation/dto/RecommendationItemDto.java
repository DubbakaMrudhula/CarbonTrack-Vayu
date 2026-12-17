package com.sustainability.recommendation.dto;

import com.sustainability.emission.entity.ActivityCategory;

import java.math.BigDecimal;
import java.util.List;

public record RecommendationItemDto(
    String activityType,
    String displayName,
    ActivityCategory category,
    BigDecimal totalKgCo2e,
    BigDecimal share,
    List<RecommendationTipDto> tips
) {}

