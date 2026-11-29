package com.sustainability.community.service;

import com.sustainability.analytics.repository.AnalyticsRepository;
import com.sustainability.community.dto.HabitDto;
import com.sustainability.community.dto.HabitTipDto;
import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.emission.entity.EmissionFactor;
import com.sustainability.emission.repository.EmissionFactorRepository;
import com.sustainability.recommendation.entity.RecommendationTip;
import com.sustainability.recommendation.repository.RecommendationTipRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@Transactional(readOnly = true)
public class CommunityHabitService {

    private final AnalyticsRepository analyticsRepository;
    private final EmissionFactorRepository emissionFactorRepository;
    private final RecommendationTipRepository tipRepository;
    private final HabitCalculator habitCalculator = new HabitCalculator();

    public CommunityHabitService(
        AnalyticsRepository analyticsRepository,
        EmissionFactorRepository emissionFactorRepository,
        RecommendationTipRepository tipRepository
    ) {
        this.analyticsRepository = analyticsRepository;
        this.emissionFactorRepository = emissionFactorRepository;
        this.tipRepository = tipRepository;
    }

    public List<HabitDto> computeHabits(Long userId, LocalDate endDate) {
        LocalDate from = endDate.minusDays(29);
        List<Object[]> rows = analyticsRepository.findUserModeGroupCounts(userId, from, endDate);

        Map<ActivityCategory, Map<String, Long>> grouped = new EnumMap<>(ActivityCategory.class);
        for (Object[] row : rows) {
            ActivityCategory cat = (ActivityCategory) row[0];
            String group = (String) row[1];
            long count = ((Number) row[2]).longValue();
            grouped.computeIfAbsent(cat, k -> new HashMap<>()).merge(group, count, Long::sum);
        }
        return habitCalculator.calculateHabits(grouped);
    }

    public List<HabitTipDto> findTipsForHabits(List<HabitDto> habits) {
        if (habits == null || habits.isEmpty()) {
            return List.of();
        }

        List<HabitTipDto> collected = new ArrayList<>();
        Map<String, Boolean> sourceFactorVerifiedCache = new HashMap<>();

        for (HabitDto habit : habits) {
            List<EmissionFactor> altFactors = emissionFactorRepository
                .findByModeGroupAndActiveTrueAndVerifiedTrue(habit.modeGroup());
            if (altFactors.isEmpty()) {
                continue;
            }
            Set<String> altTypes = altFactors.stream()
                .map(EmissionFactor::getActivityType)
                .collect(Collectors.toSet());

            List<RecommendationTip> candidates = tipRepository
                .findByActiveTrueAndAlternativeActivityTypeInOrderBySortOrderAscIdAsc(altTypes);

            int addedForHabit = 0;
            Map<Long, RecommendationTip> dedup = new LinkedHashMap<>();
            for (RecommendationTip t : candidates) {
                dedup.putIfAbsent(t.getId(), t);
            }
            for (RecommendationTip tip : dedup.values()) {
                if (addedForHabit >= 2) {
                    break;
                }
                if (tip.getActivityType() != null) {
                    boolean sourceVerified = sourceFactorVerifiedCache.computeIfAbsent(
                        tip.getActivityType(),
                        type -> emissionFactorRepository.findFirstByActivityTypeAndActiveTrueAndVerifiedTrue(type).isPresent()
                    );
                    if (!sourceVerified) {
                        continue;
                    }
                }
                collected.add(new HabitTipDto(tip.getTitle(), tip.getBody(), tip.getComparisonNote()));
                addedForHabit++;
            }
        }
        return collected;
    }
}
