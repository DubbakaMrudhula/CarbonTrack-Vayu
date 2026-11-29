package com.sustainability.leaderboard.service;

import com.sustainability.emission.entity.ActivityCategory;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

public class LeaderboardCalculator {

    public record ParticipantInput(
        Long userId,
        String username,
        boolean showBadges,
        boolean showHabits,
        int daysLogged,
        BigDecimal totalKg,
        int distinctCategories,
        Map<ActivityCategory, BigDecimal> categoryKg,
        Map<ActivityCategory, Long> categoryEntryCounts
    ) {}

    public record RankedParticipant(
        Long userId,
        String username,
        boolean showBadges,
        boolean showHabits,
        int rank,
        BigDecimal avgKgPerLoggedDay,
        int daysLogged,
        List<ActivityCategory> strengths
    ) {}

    public record CalculationResult(
        boolean available,
        String reason,
        int daysNeeded,
        int eligibleCount,
        List<RankedParticipant> allRanked,
        List<RankedParticipant> topEntries
    ) {}

    public CalculationResult calculate(
        List<ParticipantInput> inputs,
        int windowDays,
        double minCoverage,
        int minCategories,
        int minParticipants,
        int topSize,
        double strengthRatio
    ) {
        int daysNeeded = (int) Math.ceil(windowDays * minCoverage);
        if (inputs == null || inputs.isEmpty()) {
            return new CalculationResult(false, "NEEDS_MORE_PARTICIPANTS", daysNeeded, 0, List.of(), List.of());
        }

        record Qualifying(ParticipantInput input, BigDecimal avgKg) {}

        List<Qualifying> qualifying = new ArrayList<>();
        for (ParticipantInput p : inputs) {
            if (p.username() == null || p.daysLogged() < daysNeeded || p.distinctCategories() < minCategories) {
                continue;
            }
            if (p.totalKg() == null || p.totalKg().compareTo(BigDecimal.ZERO) <= 0) {
                continue;
            }
            BigDecimal avg = p.totalKg().divide(BigDecimal.valueOf(p.daysLogged()), 4, RoundingMode.HALF_UP);
            qualifying.add(new Qualifying(p, avg));
        }

        qualifying.sort(
            Comparator.comparing(Qualifying::avgKg)
                .thenComparing(q -> q.input().username().toLowerCase(Locale.ROOT))
        );

        Map<ActivityCategory, BigDecimal> categoryMeans = computeCategoryMeans(qualifying);
        Map<ActivityCategory, Integer> categoryParticipantCounts = computeCategoryParticipantCounts(qualifying);

        List<RankedParticipant> ranked = new ArrayList<>(qualifying.size());
        BigDecimal prevAvg = null;
        int currentRank = 0;

        for (int i = 0; i < qualifying.size(); i++) {
            Qualifying q = qualifying.get(i);
            if (prevAvg == null || q.avgKg().compareTo(prevAvg) != 0) {
                currentRank = i + 1;
                prevAvg = q.avgKg();
            }
            List<ActivityCategory> strengths = computeStrengths(
                q.input(), categoryMeans, categoryParticipantCounts, strengthRatio
            );
            ranked.add(new RankedParticipant(
                q.input().userId(),
                q.input().username(),
                q.input().showBadges(),
                q.input().showHabits(),
                currentRank,
                q.avgKg(),
                q.input().daysLogged(),
                strengths
            ));
        }

        int eligibleCount = ranked.size();
        if (eligibleCount < minParticipants) {
            return new CalculationResult(false, "NEEDS_MORE_PARTICIPANTS", daysNeeded, eligibleCount, ranked, List.of());
        }

        List<RankedParticipant> top = ranked.stream().limit(topSize).toList();
        return new CalculationResult(true, null, daysNeeded, eligibleCount, ranked, top);
    }

    private Map<ActivityCategory, Integer> computeCategoryParticipantCounts(List<?> qualifyingRaw) {
        Map<ActivityCategory, Integer> counts = new EnumMap<>(ActivityCategory.class);
        for (ActivityCategory cat : ActivityCategory.values()) {
            counts.put(cat, 0);
        }
        for (Object obj : qualifyingRaw) {
            ParticipantInput p = extractInput(obj);
            for (ActivityCategory cat : ActivityCategory.values()) {
                long entryCount = p.categoryEntryCounts() != null ? p.categoryEntryCounts().getOrDefault(cat, 0L) : 0L;
                if (entryCount > 0) {
                    counts.put(cat, counts.get(cat) + 1);
                }
            }
        }
        return counts;
    }

    private Map<ActivityCategory, BigDecimal> computeCategoryMeans(List<?> qualifyingRaw) {
        Map<ActivityCategory, BigDecimal> sums = new EnumMap<>(ActivityCategory.class);
        Map<ActivityCategory, Integer> counts = new EnumMap<>(ActivityCategory.class);
        for (ActivityCategory cat : ActivityCategory.values()) {
            sums.put(cat, BigDecimal.ZERO);
            counts.put(cat, 0);
        }

        for (Object obj : qualifyingRaw) {
            ParticipantInput p = extractInput(obj);
            for (ActivityCategory cat : ActivityCategory.values()) {
                long entryCount = p.categoryEntryCounts() != null ? p.categoryEntryCounts().getOrDefault(cat, 0L) : 0L;
                if (entryCount > 0) {
                    BigDecimal catKg = p.categoryKg() != null ? p.categoryKg().getOrDefault(cat, BigDecimal.ZERO) : BigDecimal.ZERO;
                    BigDecimal measure = catKg.divide(BigDecimal.valueOf(p.daysLogged()), 6, RoundingMode.HALF_UP);
                    sums.put(cat, sums.get(cat).add(measure));
                    counts.put(cat, counts.get(cat) + 1);
                }
            }
        }

        Map<ActivityCategory, BigDecimal> means = new EnumMap<>(ActivityCategory.class);
        for (ActivityCategory cat : ActivityCategory.values()) {
            int c = counts.get(cat);
            if (c > 0) {
                means.put(cat, sums.get(cat).divide(BigDecimal.valueOf(c), 6, RoundingMode.HALF_UP));
            }
        }
        return means;
    }

    private ParticipantInput extractInput(Object obj) {
        try {
            return (ParticipantInput) obj.getClass().getMethod("input").invoke(obj);
        } catch (Exception ex) {
            throw new IllegalStateException(ex);
        }
    }

    private List<ActivityCategory> computeStrengths(
        ParticipantInput p,
        Map<ActivityCategory, BigDecimal> means,
        Map<ActivityCategory, Integer> catParticipants,
        double strengthRatio
    ) {
        record StrengthRatio(ActivityCategory cat, BigDecimal ratio) {}
        List<StrengthRatio> matches = new ArrayList<>();
        BigDecimal threshold = BigDecimal.valueOf(strengthRatio);

        for (ActivityCategory cat : ActivityCategory.values()) {
            if (catParticipants.getOrDefault(cat, 0) < 5) {
                continue;
            }
            long entryCount = p.categoryEntryCounts() != null ? p.categoryEntryCounts().getOrDefault(cat, 0L) : 0L;
            if (entryCount < 3) {
                continue;
            }
            BigDecimal mean = means.get(cat);
            if (mean == null || mean.compareTo(BigDecimal.ZERO) <= 0) {
                continue;
            }
            BigDecimal catKg = p.categoryKg() != null ? p.categoryKg().getOrDefault(cat, BigDecimal.ZERO) : BigDecimal.ZERO;
            BigDecimal measure = catKg.divide(BigDecimal.valueOf(p.daysLogged()), 6, RoundingMode.HALF_UP);
            BigDecimal ratio = measure.divide(mean, 6, RoundingMode.HALF_UP);
            if (ratio.compareTo(threshold) <= 0) {
                matches.add(new StrengthRatio(cat, ratio));
            }
        }

        return matches.stream()
            .sorted(Comparator.comparing(StrengthRatio::ratio).thenComparingInt(s -> s.cat().ordinal()))
            .limit(2)
            .map(StrengthRatio::cat)
            .toList();
    }
}
