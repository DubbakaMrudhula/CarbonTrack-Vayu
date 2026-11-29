package com.sustainability.report.dto;

import com.sustainability.emission.entity.ActivityCategory;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;

public record MonthlyReportData(
    String userName,
    YearMonth month,
    LocalDate generatedDate,
    BigDecimal totalKgCo2e,
    long activityCount,
    BigDecimal dailyAverageKg,
    BigDecimal previousMonthTotalKg,
    BigDecimal previousMonthChangePct,
    List<CategoryRow> categories,
    List<TopActivityRow> topActivities,
    List<GoalResultRow> goalsEnded,
    List<UsedFactorRow> usedFactors
) {
    public record CategoryRow(
        ActivityCategory category,
        BigDecimal totalKgCo2e,
        BigDecimal sharePct
    ) {}

    public record TopActivityRow(
        String activityType,
        String displayName,
        ActivityCategory category,
        BigDecimal totalKgCo2e,
        BigDecimal sharePct
    ) {}

    public record GoalResultRow(
        String title,
        BigDecimal targetReductionPct,
        BigDecimal finalTotalKg,
        BigDecimal allowanceTotalKg,
        String status
    ) {}

    public record UsedFactorRow(
        String activityType,
        String displayName,
        String unit,
        BigDecimal factorUsed,
        String sourceName,
        String sourceYear
    ) {}
}
