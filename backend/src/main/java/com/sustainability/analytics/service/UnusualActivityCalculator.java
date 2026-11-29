package com.sustainability.analytics.service;

import com.sustainability.analytics.dto.ActivityNoteResponse;
import com.sustainability.emission.entity.ActivityCategory;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.Map;

/**
 * Pure rule based calculator comparing the last 7 days per category against 4 prior 7 day windows.
 */
public class UnusualActivityCalculator {

    public static final String INSUFFICIENT_HISTORY_REASON = "Notes need about four weeks of activity.";

    public ActivityNoteResponse calculate(
        LocalDate referenceDate,
        LocalDate earliestLogDate,
        Map<ActivityCategory, BigDecimal> currentWindowTotals,
        Map<ActivityCategory, List<BigDecimal>> priorFourWindowsTotals,
        BigDecimal minAverageKg,
        BigDecimal highRatio,
        BigDecimal lowRatio
    ) {
        if (earliestLogDate == null || earliestLogDate.isAfter(referenceDate.minusDays(27))) {
            return new ActivityNoteResponse(Collections.emptyList(), INSUFFICIENT_HISTORY_REASON);
        }

        record Candidate(ActivityNoteResponse.NoteItem item, BigDecimal absDiff) {}
        List<Candidate> candidates = new ArrayList<>();

        for (ActivityCategory cat : ActivityCategory.values()) {
            List<BigDecimal> priorWindows = priorFourWindowsTotals.getOrDefault(cat, List.of());
            if (priorWindows.size() < 4) {
                continue;
            }

            int windowsWithEntries = 0;
            BigDecimal sum = BigDecimal.ZERO;
            for (BigDecimal w : priorWindows) {
                if (w != null && w.compareTo(BigDecimal.ZERO) > 0) {
                    windowsWithEntries++;
                    sum = sum.add(w);
                }
            }

            if (windowsWithEntries < 3) {
                continue;
            }

            BigDecimal average = sum.divide(new BigDecimal("4"), 4, RoundingMode.HALF_UP);
            if (average.compareTo(minAverageKg) < 0) {
                continue;
            }

            BigDecimal current = currentWindowTotals.getOrDefault(cat, BigDecimal.ZERO).setScale(4, RoundingMode.HALF_UP);
            BigDecimal ratio = current.divide(average, 2, RoundingMode.HALF_UP);

            String direction = null;
            if (current.compareTo(average.multiply(highRatio)) >= 0) {
                direction = "HIGHER";
            } else if (current.compareTo(average.multiply(lowRatio)) <= 0) {
                direction = "LOWER";
            }

            if (direction != null) {
                BigDecimal ratioDisplay = ratio.setScale(1, RoundingMode.HALF_UP);
                String catLabel = formatCategoryLabel(cat);
                String sentence = catLabel + " emissions in the last 7 days were "
                    + ratioDisplay.toPlainString() + " times your usual weekly average.";

                ActivityNoteResponse.NoteItem item = new ActivityNoteResponse.NoteItem(
                    cat,
                    direction,
                    current.setScale(2, RoundingMode.HALF_UP),
                    average.setScale(2, RoundingMode.HALF_UP),
                    ratio,
                    sentence
                );
                candidates.add(new Candidate(item, current.subtract(average).abs()));
            }
        }

        List<ActivityNoteResponse.NoteItem> sorted = candidates.stream()
            .sorted(Comparator.comparing(Candidate::absDiff).reversed())
            .limit(3)
            .map(Candidate::item)
            .toList();

        String reason = sorted.isEmpty() ? "No unusual category changes in the last 7 days." : null;
        return new ActivityNoteResponse(sorted, reason);
    }

    private String formatCategoryLabel(ActivityCategory category) {
        return switch (category) {
            case TRANSPORTATION -> "Transportation";
            case ELECTRICITY -> "Electricity";
            case FOOD -> "Food";
            case SHOPPING -> "Shopping";
        };
    }
}
