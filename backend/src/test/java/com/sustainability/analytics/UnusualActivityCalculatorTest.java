package com.sustainability.analytics;

import com.sustainability.analytics.dto.ActivityNoteResponse;
import com.sustainability.analytics.service.UnusualActivityCalculator;
import com.sustainability.emission.entity.ActivityCategory;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class UnusualActivityCalculatorTest {

    private final UnusualActivityCalculator calculator = new UnusualActivityCalculator();

    @Test
    void returnsInsufficientHistoryWhenLessThan28Days() {
        LocalDate ref = LocalDate.of(2026, 11, 18);
        ActivityNoteResponse res = calculator.calculate(
            ref,
            ref.minusDays(10),
            Map.of(ActivityCategory.TRANSPORTATION, new BigDecimal("50")),
            Map.of(ActivityCategory.TRANSPORTATION, List.of(
                new BigDecimal("10"), new BigDecimal("10"), new BigDecimal("10"), new BigDecimal("10")
            )),
            new BigDecimal("1.0"),
            new BigDecimal("1.5"),
            new BigDecimal("0.5")
        );

        assertTrue(res.notes().isEmpty());
        assertEquals(UnusualActivityCalculator.INSUFFICIENT_HISTORY_REASON, res.reason());
    }

    @Test
    void detectsHigherAndLowerThresholdsAndIgnoresSmallAverages() {
        LocalDate ref = LocalDate.of(2026, 11, 18);
        LocalDate earliest = ref.minusDays(35);

        ActivityNoteResponse res = calculator.calculate(
            ref,
            earliest,
            Map.of(
                ActivityCategory.TRANSPORTATION, new BigDecimal("25.0"),
                ActivityCategory.ELECTRICITY, new BigDecimal("4.0"),
                ActivityCategory.FOOD, new BigDecimal("0.9"),
                ActivityCategory.SHOPPING, new BigDecimal("11.0")
            ),
            Map.of(
                ActivityCategory.TRANSPORTATION, List.of(
                    new BigDecimal("10"), new BigDecimal("10"), new BigDecimal("10"), new BigDecimal("10")
                ),
                ActivityCategory.ELECTRICITY, List.of(
                    new BigDecimal("10"), new BigDecimal("10"), new BigDecimal("10"), new BigDecimal("10")
                ),
                // Average 0.5 kg is below minAverageKg 1.0 so must be ignored
                ActivityCategory.FOOD, List.of(
                    new BigDecimal("0.5"), new BigDecimal("0.5"), new BigDecimal("0.5"), new BigDecimal("0.5")
                ),
                // Ratio 1.1 is within normal band
                ActivityCategory.SHOPPING, List.of(
                    new BigDecimal("10"), new BigDecimal("10"), new BigDecimal("10"), new BigDecimal("10")
                )
            ),
            new BigDecimal("1.0"),
            new BigDecimal("1.5"),
            new BigDecimal("0.5")
        );

        assertNull(res.reason());
        assertEquals(2, res.notes().size());
        assertEquals(ActivityCategory.TRANSPORTATION, res.notes().get(0).category());
        assertEquals("HIGHER", res.notes().get(0).direction());
        assertEquals(ActivityCategory.ELECTRICITY, res.notes().get(1).category());
        assertEquals("LOWER", res.notes().get(1).direction());
    }
}
