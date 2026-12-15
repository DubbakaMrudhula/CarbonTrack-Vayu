package com.sustainability.baseline.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;

public record BaselineResponse(
    Long id,
    Map<String, Object> answers,
    BigDecimal dailyKgEstimate,
    List<BreakdownItem> breakdown,
    List<String> notIncluded,
    List<String> assumptions,
    Instant updatedAt
) {
    public record BreakdownItem(
        String section,
        String activityType,
        String displayName,
        BigDecimal dailyKg,
        BigDecimal factorUsed,
        String unit,
        String sourceName,
        String sourceYear,
        String sourceUrl
    ) {}
}
