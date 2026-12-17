package com.sustainability.planner.dto;

import java.math.BigDecimal;
import java.util.List;

public record WhatIfResponse(
    BigDecimal baselineKg,
    BigDecimal alternativeKg,
    BigDecimal savingKg,
    BigDecimal savingPercent,
    FactorSummaryDto fromFactor,
    FactorSummaryDto toFactor,
    List<String> assumptions
) {
    public record FactorSummaryDto(
        String activityType,
        String displayName,
        String displayNameHi,
        String displayNameTe,
        String unit,
        BigDecimal factorKgCo2e,
        String sourceName,
        String sourceYear,
        String sourceUrl
    ) {}
}
