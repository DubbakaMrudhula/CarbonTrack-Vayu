package com.sustainability.wrapped.service;

import com.sustainability.activity.entity.ActivityLog;
import com.sustainability.activity.repository.ActivityLogRepository;
import com.sustainability.analytics.listener.AnalyticsCacheEvictionListener;
import com.sustainability.badge.entity.UserBadge;
import com.sustainability.badge.repository.UserBadgeRepository;
import com.sustainability.challenge.repository.UserChallengeRepository;
import com.sustainability.config.AppProperties;
import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.emission.entity.EmissionFactor;
import com.sustainability.emission.repository.EmissionFactorRepository;
import com.sustainability.goal.entity.GoalStatus;
import com.sustainability.goal.repository.GoalRepository;
import com.sustainability.wrapped.dto.WrappedResponse;
import com.sustainability.wrapped.dto.WrappedResponse.BadgeEarnedDto;
import com.sustainability.wrapped.dto.WrappedResponse.CategoryShareDto;
import com.sustainability.wrapped.dto.WrappedResponse.DayTotalDto;
import com.sustainability.wrapped.dto.WrappedResponse.EquivalentPetrolCarDto;
import com.sustainability.wrapped.dto.WrappedResponse.PersonaDto;
import com.sustainability.wrapped.dto.WrappedResponse.TopModeGroupDto;
import com.sustainability.wrapped.dto.WrappedResponse.TopTypeDto;
import com.sustainability.wrapped.service.PersonaCalculator.WrappedEntry;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.TreeMap;

@Service
public class WrappedCacheService {

    private final ActivityLogRepository activityLogRepository;
    private final GoalRepository goalRepository;
    private final UserChallengeRepository userChallengeRepository;
    private final UserBadgeRepository userBadgeRepository;
    private final EmissionFactorRepository emissionFactorRepository;
    private final AppProperties appProperties;
    private final PersonaCalculator personaCalculator = new PersonaCalculator();

    public WrappedCacheService(
        ActivityLogRepository activityLogRepository,
        GoalRepository goalRepository,
        UserChallengeRepository userChallengeRepository,
        UserBadgeRepository userBadgeRepository,
        EmissionFactorRepository emissionFactorRepository,
        AppProperties appProperties
    ) {
        this.activityLogRepository = activityLogRepository;
        this.goalRepository = goalRepository;
        this.userChallengeRepository = userChallengeRepository;
        this.userBadgeRepository = userBadgeRepository;
        this.emissionFactorRepository = emissionFactorRepository;
        this.appProperties = appProperties;
    }

    @Transactional(readOnly = true)
    @Cacheable(value = AnalyticsCacheEvictionListener.CACHE_WRAPPED, key = "#userId + '-' + #period + '-' + #value")
    public WrappedResponse computeWrapped(
        Long userId,
        String period,
        String value,
        LocalDate startDate,
        LocalDate endDate,
        LocalDate prevStart,
        LocalDate prevEnd
    ) {
        ZoneId zone = ZoneId.of(appProperties.getTimezone());
        int daysInPeriod = (int) (endDate.toEpochDay() - startDate.toEpochDay() + 1);
        List<ActivityLog> logs = activityLogRepository
            .findByUserIdAndLogDateBetweenOrderByLogDateAscIdAsc(userId, startDate, endDate);

        Map<LocalDate, BigDecimal> dayTotals = new TreeMap<>();
        for (ActivityLog l : logs) {
            dayTotals.merge(l.getLogDate(), safeKg(l.getEmissionKgCo2e()), BigDecimal::add);
        }

        int daysLogged = dayTotals.size();
        if (daysLogged < appProperties.getWrapped().getMinDays()) {
            return new WrappedResponse(
                false, "NOT_ENOUGH_ACTIVITY", period, value, startDate, endDate,
                BigDecimal.ZERO, logs.size(), daysLogged, daysInPeriod,
                null, null, null, null, 0, List.of(), 0, 0, List.of(), null, null, null
            );
        }

        BigDecimal totalSum = BigDecimal.ZERO;
        Map<String, BigDecimal> groupTotals = new HashMap<>();
        Map<String, TypeAgg> typeTotals = new HashMap<>();
        Map<ActivityCategory, BigDecimal> catTotals = new EnumMap<>(ActivityCategory.class);
        List<WrappedEntry> personaEntries = new ArrayList<>(logs.size());

        for (ActivityLog l : logs) {
            BigDecimal kg = safeKg(l.getEmissionKgCo2e());
            totalSum = totalSum.add(kg);
            EmissionFactor f = l.getEmissionFactor();
            String mg = f != null && f.getModeGroup() != null ? f.getModeGroup() : "General";
            groupTotals.merge(mg, kg, BigDecimal::add);
            typeTotals.computeIfAbsent(l.getActivityType(), k -> new TypeAgg(
                l.getActivityType(),
                f != null ? f.getDisplayName() : l.getActivityType(),
                f != null ? f.getDisplayNameHi() : null,
                f != null ? f.getDisplayNameTe() : null
            )).add(kg);
            catTotals.merge(l.getCategory(), kg, BigDecimal::add);
            personaEntries.add(new WrappedEntry(l.getCategory(), l.getActivityType(), mg, kg));
        }

        final BigDecimal totalKg = totalSum;

        TopModeGroupDto topGroup = groupTotals.entrySet().stream()
            .max(Map.Entry.comparingByValue())
            .map(e -> new TopModeGroupDto(e.getKey(), round4(e.getValue()), sharePct(e.getValue(), totalKg)))
            .orElse(null);

        TopTypeDto topType = typeTotals.values().stream()
            .max(Comparator.comparing(t -> t.kg))
            .map(t -> new TopTypeDto(t.activityType, t.displayName, t.displayNameHi, t.displayNameTe,
                round4(t.kg), sharePct(t.kg, totalKg)))
            .orElse(null);

        DayTotalDto lowestDay = dayTotals.entrySet().stream()
            .min(Map.Entry.<LocalDate, BigDecimal>comparingByValue().thenComparing(Map.Entry.comparingByKey()))
            .map(e -> new DayTotalDto(e.getKey(), round4(e.getValue())))
            .orElse(null);

        DayTotalDto highestDay = dayTotals.entrySet().stream()
            .max(Map.Entry.<LocalDate, BigDecimal>comparingByValue().thenComparing(Map.Entry.comparingByKey()))
            .map(e -> new DayTotalDto(e.getKey(), round4(e.getValue())))
            .orElse(null);

        int longestStreak = computeLongestStreakInPeriod(dayTotals);

        List<CategoryShareDto> categoryShares = catTotals.entrySet().stream()
            .sorted(Map.Entry.<ActivityCategory, BigDecimal>comparingByValue().reversed())
            .map(e -> new CategoryShareDto(e.getKey(), round4(e.getValue()), sharePct(e.getValue(), totalKg)))
            .toList();

        int goalsCompleted = (int) goalRepository.findByUserId(userId).stream()
            .filter(g -> g.getStatus() == GoalStatus.ACHIEVED
                && g.getEndDate() != null
                && !g.getEndDate().isBefore(startDate)
                && !g.getEndDate().isAfter(endDate))
            .count();

        int challengesCompleted = (int) userChallengeRepository
            .findByUserIdAndWeekStartBetweenAndStatus(userId, startDate.minusDays(6), endDate, "COMPLETED")
            .stream()
            .filter(uc -> {
                LocalDate compDate = uc.getCompletedAt() != null
                    ? uc.getCompletedAt().atZone(zone).toLocalDate()
                    : uc.getWeekStart();
                return !compDate.isBefore(startDate) && !compDate.isAfter(endDate);
            })
            .count();

        List<BadgeEarnedDto> badgesEarned = userBadgeRepository.findByUserId(userId).stream()
            .filter(ub -> ub.getAwardedAt() != null)
            .filter(ub -> {
                LocalDate awarded = ub.getAwardedAt().atZone(zone).toLocalDate();
                return !awarded.isBefore(startDate) && !awarded.isAfter(endDate);
            })
            .sorted(Comparator.comparing(UserBadge::getAwardedAt))
            .map(ub -> new BadgeEarnedDto(ub.getBadge().getCode(), ub.getBadge().getName(), ub.getAwardedAt()))
            .toList();

        EquivalentPetrolCarDto eqCar = computeEquivalentCar(totalKg);
        BigDecimal changePct = computePreviousChangePct(userId, totalKg, prevStart, prevEnd);
        PersonaDto persona = personaCalculator.calculate(
            personaEntries, daysLogged, daysInPeriod, appProperties.getWrapped()
        ).orElse(null);

        return new WrappedResponse(
            true, null, period, value, startDate, endDate,
            round4(totalKg), logs.size(), daysLogged, daysInPeriod,
            topGroup, topType, lowestDay, highestDay, longestStreak,
            categoryShares, goalsCompleted, challengesCompleted, badgesEarned,
            eqCar, changePct, persona
        );
    }

    private EquivalentPetrolCarDto computeEquivalentCar(BigDecimal totalKg) {
        Optional<EmissionFactor> carOpt = emissionFactorRepository
            .findFirstByActivityTypeAndActiveTrueAndVerifiedTrue("CAR_PETROL");
        if (carOpt.isEmpty() || carOpt.get().getFactorKgCo2e() == null
            || carOpt.get().getFactorKgCo2e().compareTo(BigDecimal.ZERO) <= 0) {
            return null;
        }
        EmissionFactor car = carOpt.get();
        BigDecimal km = totalKg.divide(car.getFactorKgCo2e(), 1, RoundingMode.HALF_UP);
        return new EquivalentPetrolCarDto(
            km, car.getFactorKgCo2e(), car.getSourceName(), car.getSourceYear(), car.getSourceUrl()
        );
    }

    private BigDecimal computePreviousChangePct(Long userId, BigDecimal currentTotal, LocalDate prevStart, LocalDate prevEnd) {
        List<ActivityLog> prevLogs = activityLogRepository
            .findByUserIdAndLogDateBetweenOrderByLogDateAscIdAsc(userId, prevStart, prevEnd);
        BigDecimal prevTotal = BigDecimal.ZERO;
        for (ActivityLog l : prevLogs) {
            prevTotal = prevTotal.add(safeKg(l.getEmissionKgCo2e()));
        }
        if (prevTotal.compareTo(BigDecimal.ZERO) <= 0) {
            return null;
        }
        return currentTotal.subtract(prevTotal)
            .multiply(new BigDecimal("100"))
            .divide(prevTotal, 1, RoundingMode.HALF_UP);
    }

    private int computeLongestStreakInPeriod(Map<LocalDate, BigDecimal> dayTotals) {
        int longest = 0;
        int current = 0;
        LocalDate prev = null;
        for (LocalDate d : dayTotals.keySet()) {
            if (prev != null && prev.plusDays(1).equals(d)) {
                current++;
            } else {
                current = 1;
            }
            if (current > longest) {
                longest = current;
            }
            prev = d;
        }
        return longest;
    }

    private BigDecimal sharePct(BigDecimal part, BigDecimal total) {
        if (total.compareTo(BigDecimal.ZERO) <= 0) {
            return BigDecimal.ZERO;
        }
        return part.multiply(new BigDecimal("100")).divide(total, 1, RoundingMode.HALF_UP);
    }

    private BigDecimal safeKg(BigDecimal v) {
        return v != null ? v : BigDecimal.ZERO;
    }

    private BigDecimal round4(BigDecimal v) {
        return v.setScale(4, RoundingMode.HALF_UP);
    }

    private static final class TypeAgg {
        final String activityType;
        final String displayName;
        final String displayNameHi;
        final String displayNameTe;
        BigDecimal kg = BigDecimal.ZERO;

        TypeAgg(String activityType, String displayName, String displayNameHi, String displayNameTe) {
            this.activityType = activityType;
            this.displayName = displayName;
            this.displayNameHi = displayNameHi;
            this.displayNameTe = displayNameTe;
        }

        void add(BigDecimal v) {
            kg = kg.add(v);
        }
    }
}
