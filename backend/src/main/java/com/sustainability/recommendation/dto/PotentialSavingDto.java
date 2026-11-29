package com.sustainability.recommendation.dto;

import java.math.BigDecimal;

public record PotentialSavingDto(
    String alternativeActivityType,
    String alternativeDisplayName,
    BigDecimal currentFactor,
    BigDecimal alternativeFactor,
    String unit,
    BigDecimal savingKgCo2e,
    String comparisonNote
) {}

