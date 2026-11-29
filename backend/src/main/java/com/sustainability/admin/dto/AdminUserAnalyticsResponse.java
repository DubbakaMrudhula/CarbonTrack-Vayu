package com.sustainability.admin.dto;

import com.sustainability.activity.dto.ActivityResponse;
import com.sustainability.analytics.dto.AnalyticsTotalsResponse;
import com.sustainability.analytics.dto.AnalyticsTrendResponse;
import com.sustainability.analytics.dto.PeriodCompareResponse;
import com.sustainability.analytics.dto.StreakResponse;

import java.util.List;

public record AdminUserAnalyticsResponse(
    AdminUserResponse user,
    AnalyticsTotalsResponse totals,
    AnalyticsTrendResponse trend,
    PeriodCompareResponse periodCompare,
    StreakResponse streak,
    List<ActivityResponse> activities,
    long totalMatchingActivities
) {}
