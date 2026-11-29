package com.sustainability.admin.dto;

import com.sustainability.analytics.dto.AnalyticsTotalsResponse;
import com.sustainability.analytics.dto.AnalyticsTrendResponse;
import com.sustainability.analytics.dto.PeriodCompareResponse;
import com.sustainability.emission.entity.ActivityCategory;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

public record AdminPlatformAnalyticsResponse(
    LocalDate from,
    LocalDate to,
    long totalRegisteredUsers,
    long activeContributors,
    AnalyticsTotalsResponse totals,
    Map<ActivityCategory, Long> categoryCounts,
    AnalyticsTrendResponse trend,
    PeriodCompareResponse periodCompare,
    List<TopActivityAggregateDto> topActivities
) {
    public record TopActivityAggregateDto(
        String activityType,
        String displayName,
        ActivityCategory category,
        long activityCount,
        BigDecimal totalKgCo2e
    ) {}
}
