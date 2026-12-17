package com.sustainability.goal;

import com.sustainability.goal.entity.Goal;
import com.sustainability.goal.service.GoalProgressCalculator;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class GoalProgressCalculatorTest {

    private GoalProgressCalculator calculator;
    private Goal goal;
    private LocalDate startDate;
    private LocalDate today;

    @BeforeEach
    void setUp() {
        calculator = new GoalProgressCalculator();
        startDate = LocalDate.of(2026, 11, 1);
        today = LocalDate.of(2026, 11, 10);

        goal = new Goal();
        goal.setId(10L);
        goal.setTitle("10% reduction goal");
        goal.setStartDate(startDate);
        goal.setEndDate(startDate.plusDays(29)); // 30 days total
        goal.setPeriodDays(30);
        goal.setBaselineDailyKg(new BigDecimal("10.00"));
        goal.setTargetDailyKg(new BigDecimal("9.00"));
    }

    @Test
    @DisplayName("Status is TOO_EARLY when fewer than 3 days have elapsed")
    void testTooEarly() {
        LocalDate earlyDay = startDate.plusDays(1); // day 2
        Map<LocalDate, BigDecimal> emissions = new HashMap<>();
        emissions.put(startDate, new BigDecimal("20.00")); // high emissions

        GoalProgressCalculator.GoalProgressResult result = calculator.calculate(
            goal, earlyDay, emissions, BigDecimal.ZERO, 1.05, 1.15
        );

        assertNotNull(result);
        assertEquals("TOO_EARLY", result.status());
        assertEquals(2, result.daysElapsed());
    }

    @Test
    @DisplayName("Status is ON_TRACK when actual emissions are below expected target")
    void testOnTrack() {
        // 10 days elapsed. Target daily is 9.00 kg. Expected total is 90.00 kg.
        Map<LocalDate, BigDecimal> emissions = new HashMap<>();
        for (int i = 0; i < 10; i++) {
            emissions.put(startDate.plusDays(i), new BigDecimal("8.00")); // 80.00 total
        }

        GoalProgressCalculator.GoalProgressResult result = calculator.calculate(
            goal, today, emissions, new BigDecimal("8.00"), 1.05, 1.15
        );

        assertNotNull(result);
        assertEquals("ON_TRACK", result.status());
        assertEquals(0, new BigDecimal("80.00").compareTo(result.actualTotalKgCo2e()));
        assertEquals(0, new BigDecimal("90.00").compareTo(result.expectedTotalKgCo2e()));
        assertTrue(result.projectedOnTrack());
    }

    @Test
    @DisplayName("Status transitions to AT_RISK and OFF_TRACK based on ratio thresholds")
    void testAtRiskAndOffTrack() {
        // 10 days elapsed. Expected is 90.00 kg.
        // At 96.00 kg, ratio is 96 / 90 = 1.0667 -> AT_RISK (1.05 < ratio <= 1.15)
        Map<LocalDate, BigDecimal> atRiskEmissions = new HashMap<>();
        for (int i = 0; i < 10; i++) {
            atRiskEmissions.put(startDate.plusDays(i), new BigDecimal("9.60"));
        }

        GoalProgressCalculator.GoalProgressResult atRiskResult = calculator.calculate(
            goal, today, atRiskEmissions, new BigDecimal("9.60"), 1.05, 1.15
        );
        assertEquals("AT_RISK", atRiskResult.status());

        // At 120.00 kg, ratio is 120 / 90 = 1.3333 -> OFF_TRACK (ratio > 1.15)
        Map<LocalDate, BigDecimal> offTrackEmissions = new HashMap<>();
        for (int i = 0; i < 10; i++) {
            offTrackEmissions.put(startDate.plusDays(i), new BigDecimal("12.00"));
        }

        GoalProgressCalculator.GoalProgressResult offTrackResult = calculator.calculate(
            goal, today, offTrackEmissions, new BigDecimal("12.00"), 1.05, 1.15
        );
        assertEquals("OFF_TRACK", offTrackResult.status());
        assertFalse(offTrackResult.projectedOnTrack());
    }

    @Test
    @DisplayName("Remaining allowance and daily pace from now compute accurately")
    void testAllowanceComputations() {
        // Total allowance = 30 days * 9.00 kg = 270.00 kg.
        // Actual used = 100.00 kg. Remaining = 170.00 kg.
        // Remaining days = 30 - 10 = 20 days.
        // Daily allowance from now = 170 / 20 = 8.50 kg/day.
        Map<LocalDate, BigDecimal> emissions = new HashMap<>();
        emissions.put(startDate, new BigDecimal("100.00"));

        GoalProgressCalculator.GoalProgressResult result = calculator.calculate(
            goal, today, emissions, BigDecimal.ZERO, 1.05, 1.15
        );

        assertEquals(0, new BigDecimal("270.00").compareTo(result.allowanceTotalKgCo2e()));
        assertEquals(0, new BigDecimal("100.00").compareTo(result.actualTotalKgCo2e()));
        assertEquals(0, new BigDecimal("170.00").compareTo(result.remainingAllowanceKgCo2e()));
        assertEquals(0, new BigDecimal("8.50").compareTo(result.dailyAllowanceFromNow()));
        assertTrue(result.dailyAllowanceAvailable());
    }
}
