package com.sustainability.benchmark.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

/**
 * Pure calculation class for evaluating platform percentiles across an anonymous cohort.
 */
public class PercentileCalculator {

    /**
     * Calculates the percentage of cohort users whose overall daily average is higher than the user's.
     *
     * @param userValue the target user's daily average
     * @param cohortValues daily averages of all eligible users in the cohort (including the user)
     * @return percentage (0.0 to 100.0) rounded to 1 decimal place
     */
    public BigDecimal calculateLowerThanPct(BigDecimal userValue, List<BigDecimal> cohortValues) {
        if (cohortValues == null || cohortValues.isEmpty() || userValue == null) {
            return BigDecimal.ZERO.setScale(1, RoundingMode.HALF_UP);
        }

        long higherCount = cohortValues.stream()
            .filter(v -> v != null && v.compareTo(userValue) > 0)
            .count();

        return BigDecimal.valueOf(higherCount)
            .multiply(new BigDecimal("100"))
            .divide(BigDecimal.valueOf(cohortValues.size()), 1, RoundingMode.HALF_UP);
    }
}

