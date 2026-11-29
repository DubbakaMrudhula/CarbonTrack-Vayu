package com.sustainability.benchmark;

import com.sustainability.benchmark.service.PercentileCalculator;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

class PercentileCalculatorTest {

    private PercentileCalculator calculator;

    @BeforeEach
    void setUp() {
        calculator = new PercentileCalculator();
    }

    @Test
    @DisplayName("Empty or null inputs produce 0.0%")
    void testEmptyOrNull() {
        assertEquals(new BigDecimal("0.0"), calculator.calculateLowerThanPct(null, Collections.emptyList()));
        assertEquals(new BigDecimal("0.0"), calculator.calculateLowerThanPct(new BigDecimal("5.0"), null));
        assertEquals(new BigDecimal("0.0"), calculator.calculateLowerThanPct(new BigDecimal("5.0"), Collections.emptyList()));
    }

    @Test
    @DisplayName("User with lowest emissions in cohort is lower than 90% of a 10-user cohort")
    void testLowestEmissions() {
        // User has 1.0 kg/day. 9 other users have 2.0 to 10.0 kg/day.
        // Cohort contains all 10 users.
        List<BigDecimal> cohort = Arrays.asList(
            new BigDecimal("1.0"),
            new BigDecimal("2.0"),
            new BigDecimal("3.0"),
            new BigDecimal("4.0"),
            new BigDecimal("5.0"),
            new BigDecimal("6.0"),
            new BigDecimal("7.0"),
            new BigDecimal("8.0"),
            new BigDecimal("9.0"),
            new BigDecimal("10.0")
        );

        BigDecimal pct = calculator.calculateLowerThanPct(new BigDecimal("1.0"), cohort);
        assertEquals(new BigDecimal("90.0"), pct);
    }

    @Test
    @DisplayName("User with highest emissions in cohort is lower than 0.0%")
    void testHighestEmissions() {
        List<BigDecimal> cohort = Arrays.asList(
            new BigDecimal("1.0"),
            new BigDecimal("2.0"),
            new BigDecimal("10.0")
        );

        BigDecimal pct = calculator.calculateLowerThanPct(new BigDecimal("10.0"), cohort);
        assertEquals(new BigDecimal("0.0"), pct);
    }

    @Test
    @DisplayName("Median user is lower than 50% of the cohort")
    void testMedianEmissions() {
        List<BigDecimal> cohort = Arrays.asList(
            new BigDecimal("1.0"),
            new BigDecimal("2.0"),
            new BigDecimal("3.0"),
            new BigDecimal("4.0")
        );

        // User is at 2.0. Users strictly higher are 3.0 and 4.0 (2 out of 4 = 50.0%)
        BigDecimal pct = calculator.calculateLowerThanPct(new BigDecimal("2.0"), cohort);
        assertEquals(new BigDecimal("50.0"), pct);
    }
}

