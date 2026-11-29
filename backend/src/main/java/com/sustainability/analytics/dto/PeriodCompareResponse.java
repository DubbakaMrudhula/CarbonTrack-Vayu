package com.sustainability.analytics.dto;

import com.sustainability.emission.entity.ActivityCategory;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Map;

public record PeriodCompareResponse(
    String period,
    LocalDate currentPeriodStart,
    LocalDate currentPeriodEnd,
    LocalDate previousPeriodStart,
    LocalDate previousPeriodEnd,
    BigDecimal currentTotalKgCo2e,
    BigDecimal previousTotalKgCo2e,
    BigDecimal absoluteChangeKgCo2e,
    BigDecimal percentageChange,
    Map<ActivityCategory, CategoryDelta> categoryDeltas
) implements Serializable {}

