package com.sustainability.analytics.service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Pure calculation class for activity streaks and historical day tracking.
 */
public class StreakCalculator {

    public record StreakDayData(LocalDate date, boolean logged, BigDecimal totalKgCo2e) {}

    public record StreakResult(int currentStreak, int longestStreak, List<StreakDayData> days) {}

    /**
     * Calculates current streak, longest streak, and last 28 days breakdown.
     * Weeks start on Monday. Current streak ends on the given date, or on the day
     * before if nothing has been logged on the given date yet.
     *
     * @param targetDate the evaluation anchor date (usually today)
     * @param dailyTotals map of logged dates to total emissions for that day
     * @param allHistoricalDates all distinct dates ever logged by the user
     * @return StreakResult
     */
    public StreakResult calculate(
        LocalDate targetDate,
        Map<LocalDate, BigDecimal> dailyTotals,
        List<LocalDate> allHistoricalDates
    ) {
        if (targetDate == null) {
            targetDate = LocalDate.now();
        }

        Set<LocalDate> loggedDatesSet = (allHistoricalDates != null)
            ? new HashSet<>(allHistoricalDates)
            : Collections.emptySet();

        // 1. Current streak calculation
        int currentStreak = 0;
        LocalDate checkDate = targetDate;

        // If nothing logged on targetDate, start checking from targetDate - 1
        if (!loggedDatesSet.contains(checkDate)) {
            checkDate = checkDate.minusDays(1);
        }

        while (loggedDatesSet.contains(checkDate)) {
            currentStreak++;
            checkDate = checkDate.minusDays(1);
        }

        // 2. Longest streak calculation historically
        int longestStreak = calculateLongestStreak(allHistoricalDates);
        if (currentStreak > longestStreak) {
            longestStreak = currentStreak;
        }

        // 3. Last 28 days list ending on targetDate
        List<StreakDayData> days = new ArrayList<>(28);
        LocalDate start28 = targetDate.minusDays(27);

        for (int i = 0; i < 28; i++) {
            LocalDate d = start28.plusDays(i);
            boolean logged = loggedDatesSet.contains(d);
            BigDecimal total = (dailyTotals != null && dailyTotals.containsKey(d))
                ? dailyTotals.get(d)
                : BigDecimal.ZERO;
            days.add(new StreakDayData(d, logged, total));
        }

        return new StreakResult(currentStreak, longestStreak, days);
    }

    public static int calculateLongestStreak(List<LocalDate> sortedDates) {
        if (sortedDates == null || sortedDates.isEmpty()) {
            return 0;
        }

        List<LocalDate> distinctSorted = sortedDates.stream()
            .distinct()
            .sorted()
            .toList();

        int maxStreak = 1;
        int currentRun = 1;

        for (int i = 1; i < distinctSorted.size(); i++) {
            LocalDate prev = distinctSorted.get(i - 1);
            LocalDate curr = distinctSorted.get(i);

            if (ChronoUnit.DAYS.between(prev, curr) == 1) {
                currentRun++;
                if (currentRun > maxStreak) {
                    maxStreak = currentRun;
                }
            } else {
                currentRun = 1;
            }
        }

        return maxStreak;
    }
}

