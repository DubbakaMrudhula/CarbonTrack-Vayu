package com.sustainability.challenge.service;

import com.sustainability.activity.entity.ActivityLog;
import com.sustainability.challenge.entity.ChallengeTemplate;
import com.sustainability.emission.entity.ActivityCategory;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Pure rule evaluator for weekly sustainability challenges.
 */
public class ChallengeEvaluator {

    public record ActivityEntry(
        LocalDate logDate,
        ActivityCategory category,
        String activityType,
        String modeGroup,
        BigDecimal emissionKg
    ) {
        public static ActivityEntry from(ActivityLog log) {
            String mg = log.getEmissionFactor() != null ? log.getEmissionFactor().getModeGroup() : null;
            return new ActivityEntry(log.getLogDate(), log.getCategory(), log.getActivityType(), mg, log.getEmissionKgCo2e());
        }
    }

    public record RuleSpec(
        String ruleType,
        int target,
        ActivityCategory category,
        Map<String, Object> ruleParams
    ) {
        public static RuleSpec from(ChallengeTemplate t) {
            return new RuleSpec(
                t.getRuleType() != null ? t.getRuleType() : "LOG_DAYS",
                t.effectiveTarget(),
                t.getCategory(),
                t.getRuleParams() != null ? t.getRuleParams() : Map.of()
            );
        }
    }

    public record EvaluationResult(int progress, boolean completed) {}

    public Optional<BigDecimal> computeEligibleBaselineAverage(
        List<BigDecimal> priorFourWeeksTotals,
        int minWeeksWithEntries,
        double minAverageKg
    ) {
        if (priorFourWeeksTotals == null || priorFourWeeksTotals.size() < 4) {
            return Optional.empty();
        }
        int nonZeroWeeks = 0;
        BigDecimal sum = BigDecimal.ZERO;
        for (BigDecimal weekTotal : priorFourWeeksTotals) {
            if (weekTotal != null && weekTotal.compareTo(BigDecimal.ZERO) > 0) {
                nonZeroWeeks++;
                sum = sum.add(weekTotal);
            }
        }
        if (nonZeroWeeks < minWeeksWithEntries) {
            return Optional.empty();
        }
        BigDecimal average = sum.divide(BigDecimal.valueOf(priorFourWeeksTotals.size()), 4, RoundingMode.HALF_UP);
        if (average.compareTo(BigDecimal.valueOf(minAverageKg)) < 0) {
            return Optional.empty();
        }
        return Optional.of(average);
    }

    public EvaluationResult evaluate(
        RuleSpec spec,
        List<ActivityEntry> weekEntries,
        List<BigDecimal> priorFourWeeksCategoryTotals,
        int minWeeksWithEntries,
        double minAverageKg,
        boolean finalizing
    ) {
        List<ActivityEntry> entries = weekEntries != null ? weekEntries : List.of();
        int target = Math.max(1, spec.target());
        String ruleType = spec.ruleType() != null ? spec.ruleType() : "LOG_DAYS";

        int progress = switch (ruleType) {
            case "DAY_WITHOUT_GROUPS" -> countDaysWithoutGroups(entries, extractStringSet(spec.ruleParams(), "groups"));
            case "DAYS_WITH_GROUPS" -> countDaysWithGroups(entries, extractStringSet(spec.ruleParams(), "groups"));
            case "DAYS_WITH_TYPES" -> countDaysWithTypes(entries, extractStringSet(spec.ruleParams(), "types"));
            case "LOG_DAYS" -> countLoggedDays(entries, spec.category());
            case "WEEK_TOTAL_BELOW_OWN_AVERAGE" -> evaluateBelowAverage(
                spec,
                entries,
                priorFourWeeksCategoryTotals,
                minWeeksWithEntries,
                minAverageKg,
                finalizing
            );
            default -> 0;
        };

        boolean completed;
        if ("WEEK_TOTAL_BELOW_OWN_AVERAGE".equals(ruleType)) {
            completed = finalizing && progress >= target;
        } else {
            completed = progress >= target;
        }

        return new EvaluationResult(progress, completed);
    }

    private int countDaysWithoutGroups(List<ActivityEntry> entries, Set<String> excludedGroups) {
        Map<LocalDate, Boolean> dayClean = new HashMap<>();
        for (ActivityEntry e : entries) {
            if (e.logDate() == null) continue;
            boolean excluded = e.modeGroup() != null && excludedGroups.contains(normalize(e.modeGroup()));
            dayClean.merge(e.logDate(), !excluded, (prev, cur) -> prev && cur);
        }
        int count = 0;
        for (Boolean clean : dayClean.values()) {
            if (Boolean.TRUE.equals(clean)) {
                count++;
            }
        }
        return count;
    }

    private int countDaysWithGroups(List<ActivityEntry> entries, Set<String> targetGroups) {
        Set<LocalDate> days = new HashSet<>();
        for (ActivityEntry e : entries) {
            if (e.logDate() != null && e.modeGroup() != null && targetGroups.contains(normalize(e.modeGroup()))) {
                days.add(e.logDate());
            }
        }
        return days.size();
    }

    private int countDaysWithTypes(List<ActivityEntry> entries, Set<String> targetTypes) {
        Set<LocalDate> days = new HashSet<>();
        for (ActivityEntry e : entries) {
            if (e.logDate() != null && e.activityType() != null && targetTypes.contains(normalize(e.activityType()))) {
                days.add(e.logDate());
            }
        }
        return days.size();
    }

    private int countLoggedDays(List<ActivityEntry> entries, ActivityCategory categoryFilter) {
        Set<LocalDate> days = new HashSet<>();
        for (ActivityEntry e : entries) {
            if (e.logDate() == null) continue;
            if (categoryFilter == null || e.category() == categoryFilter) {
                days.add(e.logDate());
            }
        }
        return days.size();
    }

    private int evaluateBelowAverage(
        RuleSpec spec,
        List<ActivityEntry> entries,
        List<BigDecimal> priorFourWeeksTotals,
        int minWeeksWithEntries,
        double minAverageKg,
        boolean finalizing
    ) {
        if (!finalizing) {
            return 0;
        }
        Optional<BigDecimal> avgOpt = computeEligibleBaselineAverage(priorFourWeeksTotals, minWeeksWithEntries, minAverageKg);
        if (avgOpt.isEmpty()) {
            return 0;
        }
        int pct = extractInt(spec.ruleParams(), "pct", 90);
        BigDecimal threshold = avgOpt.get()
            .multiply(BigDecimal.valueOf(pct))
            .divide(new BigDecimal("100"), 6, RoundingMode.HALF_UP);

        BigDecimal weekTotal = BigDecimal.ZERO;
        for (ActivityEntry e : entries) {
            if (e.emissionKg() != null && (spec.category() == null || e.category() == spec.category())) {
                weekTotal = weekTotal.add(e.emissionKg());
            }
        }
        return weekTotal.compareTo(threshold) <= 0 ? 1 : 0;
    }

    private Set<String> extractStringSet(Map<String, Object> params, String key) {
        if (params == null || !(params.get(key) instanceof List<?> list)) {
            return Set.of();
        }
        return list.stream()
            .filter(o -> o != null)
            .map(o -> normalize(String.valueOf(o)))
            .collect(Collectors.toSet());
    }

    private int extractInt(Map<String, Object> params, String key, int defaultValue) {
        if (params == null || params.get(key) == null) {
            return defaultValue;
        }
        Object val = params.get(key);
        if (val instanceof Number num) {
            return num.intValue();
        }
        try {
            return Integer.parseInt(String.valueOf(val));
        } catch (NumberFormatException ex) {
            return defaultValue;
        }
    }

    private String normalize(String s) {
        return s.trim().toLowerCase(Locale.ROOT);
    }
}
