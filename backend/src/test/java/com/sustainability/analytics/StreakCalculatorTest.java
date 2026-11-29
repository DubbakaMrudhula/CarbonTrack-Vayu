package com.sustainability.analytics;

import com.sustainability.analytics.service.StreakCalculator;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class StreakCalculatorTest {

    private StreakCalculator calculator;
    private LocalDate today;

    @BeforeEach
    void setUp() {
        calculator = new StreakCalculator();
        today = LocalDate.of(2026, 11, 15);
    }

    @Test
    @DisplayName("Empty date list produces 0 current streak and 0 longest streak")
    void testEmptyDates() {
        StreakCalculator.StreakResult resp = calculator.calculate(today, Collections.emptyMap(), Collections.emptyList());

        assertNotNull(resp);
        assertEquals(0, resp.currentStreak());
        assertEquals(0, resp.longestStreak());
        assertNotNull(resp.days());
        assertEquals(28, resp.days().size());
        for (StreakCalculator.StreakDayData b : resp.days()) {
            assertFalse(b.logged());
        }
    }

    @Test
    @DisplayName("Activity logged today yields current streak of 1")
    void testLoggedToday() {
        List<LocalDate> dates = Collections.singletonList(today);
        Map<LocalDate, BigDecimal> totals = new HashMap<>();
        totals.put(today, new BigDecimal("5.00"));

        StreakCalculator.StreakResult resp = calculator.calculate(today, totals, dates);

        assertEquals(1, resp.currentStreak());
        assertEquals(1, resp.longestStreak());
        // Last element in 28-day breakdown represents today
        assertTrue(resp.days().get(27).logged());
    }

    @Test
    @DisplayName("Consecutive 3 days ending yesterday yields current streak of 3")
    void testStreakEndingYesterday() {
        List<LocalDate> dates = Arrays.asList(
            today.minusDays(3),
            today.minusDays(2),
            today.minusDays(1)
        );
        Map<LocalDate, BigDecimal> totals = new HashMap<>();
        for (LocalDate d : dates) {
            totals.put(d, new BigDecimal("4.00"));
        }

        StreakCalculator.StreakResult resp = calculator.calculate(today, totals, dates);

        assertEquals(3, resp.currentStreak());
        assertEquals(3, resp.longestStreak());
        assertFalse(resp.days().get(27).logged()); // today not logged
        assertTrue(resp.days().get(26).logged());  // yesterday logged
    }

    @Test
    @DisplayName("Broken streak evaluates current vs longest accurately")
    void testBrokenStreak() {
        // 5 consecutive days, 2 days gap, then 2 consecutive days including today
        List<LocalDate> dates = Arrays.asList(
            today.minusDays(8),
            today.minusDays(7),
            today.minusDays(6),
            today.minusDays(5),
            today.minusDays(4),
            today.minusDays(1),
            today
        );
        Map<LocalDate, BigDecimal> totals = new HashMap<>();
        for (LocalDate d : dates) {
            totals.put(d, new BigDecimal("2.50"));
        }

        StreakCalculator.StreakResult resp = calculator.calculate(today, totals, dates);

        assertEquals(2, resp.currentStreak());
        assertEquals(5, resp.longestStreak());
    }

    @Test
    @DisplayName("Duplicate dates are safely deduped without inflating streak")
    void testDuplicateDates() {
        List<LocalDate> dates = Arrays.asList(
            today.minusDays(1),
            today.minusDays(1),
            today,
            today
        );
        Map<LocalDate, BigDecimal> totals = new HashMap<>();
        totals.put(today.minusDays(1), new BigDecimal("1.00"));
        totals.put(today, new BigDecimal("2.00"));

        StreakCalculator.StreakResult resp = calculator.calculate(today, totals, dates);

        assertEquals(2, resp.currentStreak());
        assertEquals(2, resp.longestStreak());
    }
}
