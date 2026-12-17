package com.sustainability.analytics.dto;

import com.sustainability.emission.entity.ActivityCategory;

import java.io.Serializable;
import java.math.BigDecimal;
import java.util.Map;

public record AnalyticsTotalsResponse(
    BigDecimal totalKgCo2e,
    long activityCount,
    Map<ActivityCategory, BigDecimal> perCategoryTotals,
    Map<ActivityCategory, BigDecimal> perCategoryShare,
    BigDecimal dailyAverage,
    BigDecimal equivalentKmPetrolCar,
    BigDecimal equivalentFactorUsed,
    String equivalentSourceName,
    String equivalentSourceYear
) implements Serializable {}

