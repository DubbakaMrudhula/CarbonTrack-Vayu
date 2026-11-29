package com.sustainability.planner.dto;

import java.math.BigDecimal;

public record ModeComparisonRowDto(
    String activityType,
    String displayName,
    String displayNameHi,
    String displayNameTe,
    String modeGroup,
    String unit,
    BigDecimal factor,
    BigDecimal emissionKgCo2e,
    BigDecimal differenceFromLowestKg,
    String sourceName,
    String sourceYear,
    String sourceUrl,
    String note
) {}
