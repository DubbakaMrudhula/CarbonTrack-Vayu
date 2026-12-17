package com.sustainability.goal.service;

import com.sustainability.goal.entity.Goal;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Pure calculation class for evaluating active goal progress, weekly breakdowns,
 * allowance consumption and run-rate projections.
 */
public class GoalProgressCalculator {

    public record WeeklyProgress(
        int weekNumber,
        LocalDate startDate,
        LocalDate endDate,
        int daysInWeek,
        BigDecimal actualKgCo2e,
        BigDecimal expectedKgCo2e,
        String status
    ) {}

    public record GoalProgressResult(
        Long goalId,
        String title,
        String status, // TOO_EARLY, ON_TRACK, AT_RISK, OFF_TRACK
        int daysElapsed,
        int daysLogged,
        int periodDays,
        int remainingDays,
        BigDecimal baselineDailyKg,
        BigDecimal targetDailyKg,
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

    public static final String UNLOGGED_DAYS_NOTE = "Unlogged days count as zero emissions.";

    public GoalProgressResult calculate(
        Goal goal,
        LocalDate today,
        Map<LocalDate, BigDecimal> dailyEmissions,
        BigDecimal todayTotal,
        double atRiskRatio,
        double offTrackRatio
    ) {
        if (today == null) {
            today = LocalDate.now();
        }

        LocalDate startDate = goal.getStartDate();
        LocalDate endDate = goal.getEndDate();
        int periodDays = (goal.getPeriodDays() != null && goal.getPeriodDays() > 0)
            ? goal.getPeriodDays()
            : (int) ChronoUnit.DAYS.between(startDate, endDate) + 1;

        BigDecimal targetDaily = (goal.getTargetDailyKg() != null)
            ? goal.getTargetDailyKg()
            : BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP);

        BigDecimal baselineDaily = (goal.getBaselineDailyKg() != null)
            ? goal.getBaselineDailyKg()
            : BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP);

        LocalDate evalDate = today.isAfter(endDate) ? endDate : today;

        int daysElapsed = 0;
        int daysLogged = 0;
        BigDecimal actualTotal = BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP);

        if (!today.isBefore(startDate)) {
            daysElapsed = (int) ChronoUnit.DAYS.between(startDate, evalDate) + 1;
            if (daysElapsed > periodDays) {
                daysElapsed = periodDays;
            }

            LocalDate cursor = startDate;
            while (!cursor.isAfter(evalDate)) {
                if (dailyEmissions != null && dailyEmissions.containsKey(cursor)) {
                    BigDecimal dTotal = dailyEmissions.get(cursor);
                    if (dTotal != null && dTotal.compareTo(BigDecimal.ZERO) > 0) {
                        actualTotal = actualTotal.add(dTotal);
                        daysLogged++;
                    }
                }
                cursor = cursor.plusDays(1);
            }
        }

        actualTotal = actualTotal.setScale(4, RoundingMode.HALF_UP);

        BigDecimal expectedTotal = targetDaily.multiply(BigDecimal.valueOf(daysElapsed))
            .setScale(4, RoundingMode.HALF_UP);

        // Status evaluation
        String status;
        if (daysElapsed < 3) {
            status = "TOO_EARLY";
        } else {
            BigDecimal ratio;
            if (expectedTotal.compareTo(BigDecimal.ZERO) == 0) {
                ratio = (actualTotal.compareTo(BigDecimal.ZERO) == 0)
                    ? BigDecimal.ONE
                    : new BigDecimal("999.00");
            } else {
                ratio = actualTotal.divide(expectedTotal, 4, RoundingMode.HALF_UP);
            }

            if (ratio.compareTo(BigDecimal.valueOf(atRiskRatio)) <= 0) {
                status = "ON_TRACK";
            } else if (ratio.compareTo(BigDecimal.valueOf(offTrackRatio)) <= 0) {
                status = "AT_RISK";
            } else {
                status = "OFF_TRACK";
            }
        }

        BigDecimal allowanceTotal = targetDaily.multiply(BigDecimal.valueOf(periodDays))
            .setScale(4, RoundingMode.HALF_UP);

        BigDecimal projectedTotal = (daysElapsed > 0)
            ? actualTotal.divide(BigDecimal.valueOf(daysElapsed), 6, RoundingMode.HALF_UP)
                .multiply(BigDecimal.valueOf(periodDays))
                .setScale(4, RoundingMode.HALF_UP)
            : BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP);

        boolean projectedOnTrack = projectedTotal.compareTo(allowanceTotal) <= 0;

        BigDecimal remainingAllowance = allowanceTotal.subtract(actualTotal)
            .setScale(4, RoundingMode.HALF_UP);

        int remainingDays = periodDays - daysElapsed;
        if (remainingDays < 0) remainingDays = 0;

        BigDecimal dailyAllowanceFromNow = null;
        boolean dailyAllowanceAvailable = false;

        if (remainingDays > 0 && remainingAllowance.compareTo(BigDecimal.ZERO) > 0) {
            dailyAllowanceFromNow = remainingAllowance.divide(BigDecimal.valueOf(remainingDays), 4, RoundingMode.HALF_UP);
            dailyAllowanceAvailable = true;
        }

        // Today metrics
        BigDecimal todayActual = (todayTotal != null)
            ? todayTotal.setScale(4, RoundingMode.HALF_UP)
            : BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP);

        BigDecimal todayTarget = targetDaily.setScale(4, RoundingMode.HALF_UP);
        boolean todayOnTrack = todayActual.compareTo(todayTarget) <= 0;

        // Weekly progress breakdown
        List<WeeklyProgress> weeklyList = new ArrayList<>();
        LocalDate weekCursor = startDate;
        int weekNumber = 1;

        while (!weekCursor.isAfter(endDate)) {
            LocalDate wEnd = weekCursor.plusDays(6);
            if (wEnd.isAfter(endDate)) {
                wEnd = endDate;
            }

            int daysInWeek = (int) ChronoUnit.DAYS.between(weekCursor, wEnd) + 1;
            BigDecimal weekExpected = targetDaily.multiply(BigDecimal.valueOf(daysInWeek))
                .setScale(4, RoundingMode.HALF_UP);

            BigDecimal weekActual = BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP);
            String weekStatus = "NOT_STARTED";

            if (!today.isBefore(weekCursor)) {
                LocalDate weekEval = today.isAfter(wEnd) ? wEnd : today;
                LocalDate d = weekCursor;
                while (!d.isAfter(weekEval)) {
                    if (dailyEmissions != null && dailyEmissions.containsKey(d)) {
                        BigDecimal v = dailyEmissions.get(d);
                        if (v != null) {
                            weekActual = weekActual.add(v);
                        }
                    }
                    d = d.plusDays(1);
                }

                int daysElapsedInWeek = (int) ChronoUnit.DAYS.between(weekCursor, weekEval) + 1;
                BigDecimal elapsedExpected = targetDaily.multiply(BigDecimal.valueOf(daysElapsedInWeek))
                    .setScale(4, RoundingMode.HALF_UP);

                if (today.isAfter(wEnd)) {
                    weekStatus = (weekActual.compareTo(weekExpected) <= 0) ? "COMPLETED" : "OFF_TRACK";
                } else {
                    if (daysElapsedInWeek < 2) {
                        weekStatus = "ON_TRACK";
                    } else if (elapsedExpected.compareTo(BigDecimal.ZERO) == 0) {
                        weekStatus = (weekActual.compareTo(BigDecimal.ZERO) == 0) ? "ON_TRACK" : "OFF_TRACK";
                    } else {
                        BigDecimal wRatio = weekActual.divide(elapsedExpected, 4, RoundingMode.HALF_UP);
                        if (wRatio.compareTo(BigDecimal.valueOf(atRiskRatio)) <= 0) {
                            weekStatus = "ON_TRACK";
                        } else if (wRatio.compareTo(BigDecimal.valueOf(offTrackRatio)) <= 0) {
                            weekStatus = "AT_RISK";
                        } else {
                            weekStatus = "OFF_TRACK";
                        }
                    }
                }
            }

            weeklyList.add(new WeeklyProgress(
                weekNumber,
                weekCursor,
                wEnd,
                daysInWeek,
                weekActual.setScale(4, RoundingMode.HALF_UP),
                weekExpected,
                weekStatus
            ));

            weekCursor = wEnd.plusDays(1);
            weekNumber++;
        }

        return new GoalProgressResult(
            goal.getId(),
            goal.getTitle(),
            status,
            daysElapsed,
            daysLogged,
            periodDays,
            remainingDays,
            baselineDaily,
            targetDaily,
            expectedTotal,
            actualTotal,
            allowanceTotal,
            projectedTotal,
            projectedOnTrack,
            remainingAllowance,
            dailyAllowanceFromNow,
            dailyAllowanceAvailable,
            todayActual,
            todayTarget,
            todayOnTrack,
            weeklyList,
            UNLOGGED_DAYS_NOTE
        );
    }
}

