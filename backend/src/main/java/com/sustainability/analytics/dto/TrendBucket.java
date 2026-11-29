package com.sustainability.analytics.dto;

import com.sustainability.emission.entity.ActivityCategory;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Map;

public record TrendBucket(
    String periodKey,
    LocalDate startDate,
    LocalDate endDate,
    BigDecimal totalKgCo2e,
    Map<ActivityCategory, BigDecimal> categoryTotals
) implements Serializable {}

