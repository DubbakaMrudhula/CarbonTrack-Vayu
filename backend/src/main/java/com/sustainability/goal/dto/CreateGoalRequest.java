package com.sustainability.goal.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;

public record CreateGoalRequest(
    @NotBlank(message = "Goal title is required")
    @Size(max = 200, message = "Goal title must not exceed 200 characters")
    String title,

    @NotNull(message = "Target reduction percentage is required")
    @DecimalMin(value = "1.0", message = "Target reduction percentage must be at least 1%")
    @DecimalMax(value = "90.0", message = "Target reduction percentage cannot exceed 90%")
    BigDecimal targetReductionPct,

    @NotNull(message = "Start date is required")
    LocalDate startDate,

    @NotNull(message = "End date is required")
    LocalDate endDate
) {}

