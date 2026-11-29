package com.sustainability.community.service;

import com.sustainability.community.dto.HabitDto;
import com.sustainability.emission.entity.ActivityCategory;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;

public class HabitCalculator {

    public static final int MIN_CATEGORY_ENTRIES = 5;
    public static final int MAX_HABITS = 3;

    private record ScoredHabit(HabitDto dto, double sharePct, long topCount) {}

    public List<HabitDto> calculateHabits(Map<ActivityCategory, Map<String, Long>> countsByCategoryAndGroup) {
        if (countsByCategoryAndGroup == null || countsByCategoryAndGroup.isEmpty()) {
            return List.of();
        }

        List<ScoredHabit> candidates = new ArrayList<>();
        for (Map.Entry<ActivityCategory, Map<String, Long>> catEntry : countsByCategoryAndGroup.entrySet()) {
            ActivityCategory category = catEntry.getKey();
            Map<String, Long> groupCounts = catEntry.getValue();
            if (groupCounts == null || groupCounts.isEmpty()) {
                continue;
            }

            long totalEntries = groupCounts.values().stream()
                .mapToLong(v -> v != null && v > 0 ? v : 0L)
                .sum();
            if (totalEntries < MIN_CATEGORY_ENTRIES) {
                continue;
            }

            Map.Entry<String, Long> topGroup = groupCounts.entrySet().stream()
                .filter(e -> e.getKey() != null && e.getValue() != null && e.getValue() > 0)
                .max(Comparator.<Map.Entry<String, Long>>comparingLong(Map.Entry::getValue)
                    .thenComparing(Map.Entry::getKey, Comparator.reverseOrder()))
                .orElse(null);

            if (topGroup == null) {
                continue;
            }

            double pct = (topGroup.getValue() * 100.0) / totalEntries;
            String bucket;
            if (pct >= 70.0) {
                bucket = "MOST";
            } else if (pct >= 40.0) {
                bucket = "MANY";
            } else {
                continue;
            }

            candidates.add(new ScoredHabit(
                new HabitDto(category, topGroup.getKey(), bucket),
                pct,
                topGroup.getValue()
            ));
        }

        return candidates.stream()
            .sorted(Comparator.comparingDouble(ScoredHabit::sharePct).reversed()
                .thenComparing(Comparator.comparingLong(ScoredHabit::topCount).reversed())
                .thenComparingInt(c -> c.dto().category().ordinal()))
            .limit(MAX_HABITS)
            .map(ScoredHabit::dto)
            .toList();
    }
}
