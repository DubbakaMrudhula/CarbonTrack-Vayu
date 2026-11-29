package com.sustainability.goal.dto;

import com.sustainability.goal.entity.GoalStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public record GoalResponse(
    Long id,
    String title,
    BigDecimal targetReductionPct,
    LocalDate startDate,
    LocalDate endDate,
    Integer periodDays,
    GoalStatus status,
    BigDecimal baselineDailyKg,
    BigDecimal targetDailyKg,
    BigDecimal allowanceTotalKgCo2e,
    BigDecimal finalTotalKg,
    Instant completedAt,
    Instant createdAt
) {}

