package com.sustainability.explore.service;

import com.sustainability.explore.dto.ExploreDtos.GardenCellDto;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Pure calculator for the 14-day Living Garden states.
 */
public class GardenCalculator {

    public List<GardenCellDto> calculateCells(
        LocalDate endDate,
        int days,
        Map<LocalDate, BigDecimal> dailyTotals,
        BigDecimal referenceKg,
        double steadyMaxRatio
    ) {
        if (referenceKg == null || referenceKg.compareTo(BigDecimal.ZERO) <= 0) {
            return List.of();
        }
        BigDecimal steadyThreshold = referenceKg.multiply(BigDecimal.valueOf(steadyMaxRatio));
        List<GardenCellDto> cells = new ArrayList<>(days);
        for (int i = days - 1; i >= 0; i--) {
            LocalDate d = endDate.minusDays(i);
            if (!dailyTotals.containsKey(d)) {
                cells.add(new GardenCellDto(d, BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP), "SEED"));
                continue;
            }
            BigDecimal total = dailyTotals.get(d);
            BigDecimal safeTotal = total != null ? total.setScale(4, RoundingMode.HALF_UP) : BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP);
            String state;
            if (safeTotal.compareTo(referenceKg) <= 0) {
                state = "THRIVING";
            } else if (safeTotal.compareTo(steadyThreshold) <= 0) {
                state = "STEADY";
            } else {
                state = "DRY";
            }
            cells.add(new GardenCellDto(d, safeTotal, state));
        }
        return cells;
    }
}
