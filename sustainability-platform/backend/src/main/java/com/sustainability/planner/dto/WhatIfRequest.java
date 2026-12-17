package com.sustainability.planner.dto;

import com.sustainability.emission.entity.ActivityCategory;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public record WhatIfRequest(
    ActivityCategory category,
    @NotBlank String fromActivityType,
    @NotBlank String toActivityType,
    String unit,
    @NotNull @DecimalMin(value = "0.0", inclusive = false) BigDecimal quantityPerOccurrence,
    @NotNull @Min(1) @Max(14) Integer occurrencesPerWeek,
    @NotNull @Min(1) @Max(52) Integer weeks
) {
    public WhatIfRequest(
        String fromActivityType,
        String toActivityType,
        BigDecimal quantityPerOccurrence,
        Integer occurrencesPerWeek,
        Integer weeks
    ) {
        this(null, fromActivityType, toActivityType, null, quantityPerOccurrence, occurrencesPerWeek, weeks);
    }
}
