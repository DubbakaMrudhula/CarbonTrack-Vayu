package com.sustainability.recommendation.dto;

import java.util.Collections;
import java.util.List;

public record RecommendationsResponse(
    int days,
    List<RecommendationItemDto> items,
    String reason,
    String source,
    boolean aiEnabled,
    String aiSummary,
    List<AiRecommendationDto> aiRecommendations,
    String aiMessage
) {
    public RecommendationsResponse(int days, List<RecommendationItemDto> items, String reason) {
        this(days, items, reason, "RULE_BASED", false, null, Collections.emptyList(), null);
    }
}
