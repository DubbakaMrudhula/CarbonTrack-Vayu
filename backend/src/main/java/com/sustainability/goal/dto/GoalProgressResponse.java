package com.sustainability.goal.dto;

import com.sustainability.goal.service.GoalProgressCalculator.WeeklyProgress;

import java.math.BigDecimal;
import java.util.List;

public record GoalProgressResponse(
    GoalResponse goal,
    String status,
    int daysElapsed,
    int daysLogged,
    int periodDays,
    int remainingDays,
    BigDecimal expectedTotalKgCo2e,
    BigDecimal actualTotalKgCo2e,
    BigDecimal allowanceTotalKgCo2e,
    BigDecimal projectedTotalKgCo2e,
    boolean projectedOnTrack,
    BigDecimal remainingAllowanceKgCo2e,
    BigDecimal dailyAllowanceFromNow,
    boolean dailyAllowanceAvailable,
    BigDecimal todayActualKgCo2e,
    BigDecimal todayTargetKgCo2e,
    boolean todayOnTrack,
    List<WeeklyProgress> weeklyProgress,
    String unloggedDaysNote
) {}

