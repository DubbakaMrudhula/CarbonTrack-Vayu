package com.sustainability.analytics.service;

import com.sustainability.analytics.dto.AnalyticsTotalsResponse;
import com.sustainability.analytics.dto.AnalyticsTrendResponse;
import com.sustainability.analytics.dto.CategoryDelta;
import com.sustainability.analytics.dto.PeriodCompareResponse;
import com.sustainability.analytics.dto.StreakResponse;
import com.sustainability.analytics.dto.TrendBucket;
import com.sustainability.analytics.listener.AnalyticsCacheEvictionListener;
import com.sustainability.analytics.repository.AnalyticsRepository;
import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.emission.entity.EmissionFactor;
import com.sustainability.emission.repository.EmissionFactorRepository;
import com.sustainability.exception.ResourceNotFoundException;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
@Transactional(readOnly = true)
public class AnalyticsService {

    private static final Logger log = LoggerFactory.getLogger(AnalyticsService.class);

    private final AnalyticsRepository analyticsRepository;
    private final EmissionFactorRepository emissionFactorRepository;
    private final UserRepository userRepository;
    private final StreakCalculator streakCalculator = new StreakCalculator();

    public AnalyticsService(
        AnalyticsRepository analyticsRepository,
        EmissionFactorRepository emissionFactorRepository,
        UserRepository userRepository
    ) {
        this.analyticsRepository = analyticsRepository;
        this.emissionFactorRepository = emissionFactorRepository;
        this.userRepository = userRepository;
    }

    private User getAuthenticatedUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || auth.getName() == null) {
            throw new BadCredentialsException("No authenticated user in security context");
        }
        String email = auth.getName().toLowerCase().trim();
        return userRepository.findByEmail(email)
            .orElseThrow(() -> new ResourceNotFoundException("Authenticated user not found: " + email));
    }

    private void validateDateRange(LocalDate from, LocalDate to) {
        if (from == null || to == null) {
            throw new IllegalArgumentException("From and to dates are required");
        }
        if (from.isAfter(to)) {
            throw new IllegalArgumentException("From date cannot be after to date");
        }
        long days = ChronoUnit.DAYS.between(from, to) + 1;
        if (days > 366) {
            throw new IllegalArgumentException("Date range cannot exceed 366 days");
        }
    }

    @Cacheable(value = AnalyticsCacheEvictionListener.CACHE_TOTALS, key = "T(org.springframework.security.core.context.SecurityContextHolder).getContext().getAuthentication().getName() + ':' + #from + ':' + #to")
    public AnalyticsTotalsResponse getTotals(LocalDate from, LocalDate to) {
        long start = System.nanoTime();
        validateDateRange(from, to);
        User user = getAuthenticatedUser();

        List<Object[]> rows = analyticsRepository.findCategoryTotals(user.getId(), from, to);

        Map<ActivityCategory, BigDecimal> perCategoryTotals = new EnumMap<>(ActivityCategory.class);
        for (ActivityCategory cat : ActivityCategory.values()) {
            perCategoryTotals.put(cat, BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP));
        }

        BigDecimal totalKgCo2e = BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP);
        long totalCount = 0;

        for (Object[] row : rows) {
            ActivityCategory category = (ActivityCategory) row[0];
            BigDecimal catTotal = (BigDecimal) row[1];
            long count = ((Number) row[2]).longValue();

            if (catTotal != null) {
                catTotal = catTotal.setScale(4, RoundingMode.HALF_UP);
                perCategoryTotals.put(category, catTotal);
                totalKgCo2e = totalKgCo2e.add(catTotal);
            }
            totalCount += count;
        }

        Map<ActivityCategory, BigDecimal> perCategoryShare = new EnumMap<>(ActivityCategory.class);
        for (ActivityCategory cat : ActivityCategory.values()) {
            BigDecimal catTotal = perCategoryTotals.get(cat);
            if (totalKgCo2e.compareTo(BigDecimal.ZERO) > 0) {
                BigDecimal share = catTotal.multiply(new BigDecimal("100"))
                    .divide(totalKgCo2e, 2, RoundingMode.HALF_UP);
                perCategoryShare.put(cat, share);
            } else {
                perCategoryShare.put(cat, BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
            }
        }

        long daysInRange = ChronoUnit.DAYS.between(from, to) + 1;
        BigDecimal dailyAverage = (daysInRange > 0)
            ? totalKgCo2e.divide(BigDecimal.valueOf(daysInRange), 4, RoundingMode.HALF_UP)
            : BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP);

        BigDecimal equivalentKm = null;
        BigDecimal equivalentFactorUsed = null;
        String equivalentSourceName = null;
        String equivalentSourceYear = null;

        Optional<EmissionFactor> carPetrolOpt = emissionFactorRepository.findByActivityTypeAndUnit("CAR_PETROL", "km");
        if (carPetrolOpt.isPresent()) {
            EmissionFactor factor = carPetrolOpt.get();
            if (factor.isActive() && factor.isVerified() && factor.getFactorKgCo2e() != null && factor.getFactorKgCo2e().compareTo(BigDecimal.ZERO) > 0) {
                equivalentFactorUsed = factor.getFactorKgCo2e();
                equivalentSourceName = factor.getSourceName();
                equivalentSourceYear = factor.getSourceYear();
                equivalentKm = totalKgCo2e.divide(factor.getFactorKgCo2e(), 2, RoundingMode.HALF_UP);
            }
        }

        double durationMs = (System.nanoTime() - start) / 1_000_000.0;
        log.debug("Analytics totals for user {} over {} to {} computed in {} ms", user.getId(), from, to, durationMs);

        return new AnalyticsTotalsResponse(
            totalKgCo2e,
            totalCount,
            perCategoryTotals,
            perCategoryShare,
            dailyAverage,
            equivalentKm,
            equivalentFactorUsed,
            equivalentSourceName,
            equivalentSourceYear
        );
    }

    @Cacheable(value = AnalyticsCacheEvictionListener.CACHE_TREND, key = "T(org.springframework.security.core.context.SecurityContextHolder).getContext().getAuthentication().getName() + ':' + #granularity + ':' + #from + ':' + #to")
    public AnalyticsTrendResponse getTrend(String granularity, LocalDate from, LocalDate to) {
        long start = System.nanoTime();
        validateDateRange(from, to);
        User user = getAuthenticatedUser();

        String gran = (granularity != null) ? granularity.toUpperCase() : "DAILY";
        if (!gran.equals("DAILY") && !gran.equals("WEEKLY") && !gran.equals("MONTHLY")) {
            gran = "DAILY";
        }

        List<Object[]> rows = analyticsRepository.findDailyCategoryAggregates(user.getId(), from, to);

        // Group rows by logDate and category
        Map<LocalDate, Map<ActivityCategory, BigDecimal>> dailyMap = new HashMap<>();
        for (Object[] r : rows) {
            LocalDate d = (LocalDate) r[0];
            ActivityCategory cat = (ActivityCategory) r[1];
            BigDecimal val = (BigDecimal) r[2];
            dailyMap.computeIfAbsent(d, k -> new EnumMap<>(ActivityCategory.class)).put(cat, val);
        }

        List<TrendBucket> buckets = new ArrayList<>();

        if ("DAILY".equals(gran)) {
            LocalDate cursor = from;
            while (!cursor.isAfter(to)) {
                Map<ActivityCategory, BigDecimal> catTotals = new EnumMap<>(ActivityCategory.class);
                BigDecimal bucketTotal = BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP);

                Map<ActivityCategory, BigDecimal> existing = dailyMap.get(cursor);
                for (ActivityCategory cat : ActivityCategory.values()) {
                    BigDecimal val = (existing != null && existing.containsKey(cat))
                        ? existing.get(cat).setScale(4, RoundingMode.HALF_UP)
                        : BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP);
                    catTotals.put(cat, val);
                    bucketTotal = bucketTotal.add(val);
                }

                buckets.add(new TrendBucket(cursor.toString(), cursor, cursor, bucketTotal, catTotals));
                cursor = cursor.plusDays(1);
            }
        } else if ("WEEKLY".equals(gran)) {
            // Weeks start on Monday
            LocalDate weekStart = from.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
            while (!weekStart.isAfter(to)) {
                LocalDate weekEnd = weekStart.plusDays(6);
                LocalDate bucketStart = weekStart.isBefore(from) ? from : weekStart;
                LocalDate bucketEnd = weekEnd.isAfter(to) ? to : weekEnd;

                Map<ActivityCategory, BigDecimal> catTotals = new EnumMap<>(ActivityCategory.class);
                for (ActivityCategory c : ActivityCategory.values()) {
                    catTotals.put(c, BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP));
                }
                BigDecimal bucketTotal = BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP);

                LocalDate d = bucketStart;
                while (!d.isAfter(bucketEnd)) {
                    Map<ActivityCategory, BigDecimal> existing = dailyMap.get(d);
                    if (existing != null) {
                        for (Map.Entry<ActivityCategory, BigDecimal> entry : existing.entrySet()) {
                            BigDecimal updated = catTotals.get(entry.getKey()).add(entry.getValue());
                            catTotals.put(entry.getKey(), updated.setScale(4, RoundingMode.HALF_UP));
                            bucketTotal = bucketTotal.add(entry.getValue());
                        }
                    }
                    d = d.plusDays(1);
                }

                String periodKey = weekStart.toString();
                buckets.add(new TrendBucket(periodKey, bucketStart, bucketEnd, bucketTotal.setScale(4, RoundingMode.HALF_UP), catTotals));
                weekStart = weekStart.plusWeeks(1);
            }
        } else {
            // MONTHLY
            LocalDate monthStart = from.with(TemporalAdjusters.firstDayOfMonth());
            while (!monthStart.isAfter(to)) {
                LocalDate monthEnd = monthStart.with(TemporalAdjusters.lastDayOfMonth());
                LocalDate bucketStart = monthStart.isBefore(from) ? from : monthStart;
                LocalDate bucketEnd = monthEnd.isAfter(to) ? to : monthEnd;

                Map<ActivityCategory, BigDecimal> catTotals = new EnumMap<>(ActivityCategory.class);
                for (ActivityCategory c : ActivityCategory.values()) {
                    catTotals.put(c, BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP));
                }
                BigDecimal bucketTotal = BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP);

                LocalDate d = bucketStart;
                while (!d.isAfter(bucketEnd)) {
                    Map<ActivityCategory, BigDecimal> existing = dailyMap.get(d);
                    if (existing != null) {
                        for (Map.Entry<ActivityCategory, BigDecimal> entry : existing.entrySet()) {
                            BigDecimal updated = catTotals.get(entry.getKey()).add(entry.getValue());
                            catTotals.put(entry.getKey(), updated.setScale(4, RoundingMode.HALF_UP));
                            bucketTotal = bucketTotal.add(entry.getValue());
                        }
                    }
                    d = d.plusDays(1);
                }

                String periodKey = monthStart.getYear() + "-" + String.format("%02d", monthStart.getMonthValue());
                buckets.add(new TrendBucket(periodKey, bucketStart, bucketEnd, bucketTotal.setScale(4, RoundingMode.HALF_UP), catTotals));
                monthStart = monthStart.plusMonths(1);
            }
        }

        double durationMs = (System.nanoTime() - start) / 1_000_000.0;
        log.debug("Analytics trend for user {} ({}) computed in {} ms", user.getId(), gran, durationMs);

        return new AnalyticsTrendResponse(gran, from, to, buckets);
    }

    @Cacheable(value = AnalyticsCacheEvictionListener.CACHE_PERIOD_COMPARE, key = "T(org.springframework.security.core.context.SecurityContextHolder).getContext().getAuthentication().getName() + ':' + #period + ':' + #date")
    public PeriodCompareResponse getPeriodCompare(String period, LocalDate date) {
        long start = System.nanoTime();
        if (date == null) {
            date = LocalDate.now();
        }
        User user = getAuthenticatedUser();

        String p = (period != null) ? period.toUpperCase() : "WEEK";
        LocalDate curStart, curEnd, prevStart, prevEnd;

        if ("MONTH".equals(p)) {
            curStart = date.with(TemporalAdjusters.firstDayOfMonth());
            curEnd = date.with(TemporalAdjusters.lastDayOfMonth());
            prevStart = curStart.minusMonths(1);
            prevEnd = prevStart.with(TemporalAdjusters.lastDayOfMonth());
        } else {
            p = "WEEK";
            curStart = date.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
            curEnd = curStart.plusDays(6);
            prevStart = curStart.minusWeeks(1);
            prevEnd = prevStart.plusDays(6);
        }

        List<Object[]> curRows = analyticsRepository.findCategoryTotals(user.getId(), curStart, curEnd);
        List<Object[]> prevRows = analyticsRepository.findCategoryTotals(user.getId(), prevStart, prevEnd);

        Map<ActivityCategory, BigDecimal> curMap = new EnumMap<>(ActivityCategory.class);
        Map<ActivityCategory, BigDecimal> prevMap = new EnumMap<>(ActivityCategory.class);

        for (ActivityCategory c : ActivityCategory.values()) {
            curMap.put(c, BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP));
            prevMap.put(c, BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP));
        }

        BigDecimal curTotal = BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP);
        for (Object[] r : curRows) {
            ActivityCategory cat = (ActivityCategory) r[0];
            BigDecimal val = (BigDecimal) r[1];
            if (val != null) {
                val = val.setScale(4, RoundingMode.HALF_UP);
                curMap.put(cat, val);
                curTotal = curTotal.add(val);
            }
        }

        BigDecimal prevTotal = BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP);
        for (Object[] r : prevRows) {
            ActivityCategory cat = (ActivityCategory) r[0];
            BigDecimal val = (BigDecimal) r[1];
            if (val != null) {
                val = val.setScale(4, RoundingMode.HALF_UP);
                prevMap.put(cat, val);
                prevTotal = prevTotal.add(val);
            }
        }

        BigDecimal absChange = curTotal.subtract(prevTotal).setScale(4, RoundingMode.HALF_UP);
        BigDecimal pctChange = null;
        if (prevTotal.compareTo(BigDecimal.ZERO) > 0) {
            pctChange = absChange.multiply(new BigDecimal("100"))
                .divide(prevTotal, 2, RoundingMode.HALF_UP);
        }

        Map<ActivityCategory, CategoryDelta> deltas = new EnumMap<>(ActivityCategory.class);
        for (ActivityCategory c : ActivityCategory.values()) {
            BigDecimal cVal = curMap.get(c);
            BigDecimal pVal = prevMap.get(c);
            BigDecimal cAbs = cVal.subtract(pVal).setScale(4, RoundingMode.HALF_UP);
            BigDecimal cPct = null;
            if (pVal.compareTo(BigDecimal.ZERO) > 0) {
                cPct = cAbs.multiply(new BigDecimal("100")).divide(pVal, 2, RoundingMode.HALF_UP);
            }
            deltas.put(c, new CategoryDelta(cVal, pVal, cAbs, cPct));
        }

        double durationMs = (System.nanoTime() - start) / 1_000_000.0;
        log.debug("Analytics period compare ({}) for user {} computed in {} ms", p, user.getId(), durationMs);

        return new PeriodCompareResponse(
            p,
            curStart,
            curEnd,
            prevStart,
            prevEnd,
            curTotal,
            prevTotal,
            absChange,
            pctChange,
            deltas
        );
    }

    @Cacheable(value = AnalyticsCacheEvictionListener.CACHE_STREAK, key = "T(org.springframework.security.core.context.SecurityContextHolder).getContext().getAuthentication().getName() + ':' + #date")
    public StreakResponse getStreak(LocalDate date) {
        long start = System.nanoTime();
        if (date == null) {
            date = LocalDate.now();
        }
        User user = getAuthenticatedUser();

        List<LocalDate> allDates = analyticsRepository.findAllHistoricalLogDates(user.getId());

        LocalDate start28 = date.minusDays(27);
        List<Object[]> dailyRows = analyticsRepository.findDailyTotals(user.getId(), start28, date);

        Map<LocalDate, BigDecimal> dailyTotals = new HashMap<>();
        for (Object[] r : dailyRows) {
            LocalDate d = (LocalDate) r[0];
            BigDecimal tot = (BigDecimal) r[1];
            dailyTotals.put(d, (tot != null) ? tot.setScale(4, RoundingMode.HALF_UP) : BigDecimal.ZERO);
        }

        StreakCalculator.StreakResult res = streakCalculator.calculate(date, dailyTotals, allDates);

        List<StreakResponse.StreakDayDto> dayDtos = res.days().stream()
            .map(d -> new StreakResponse.StreakDayDto(d.date(), d.logged(), d.totalKgCo2e()))
            .toList();

        double durationMs = (System.nanoTime() - start) / 1_000_000.0;
        log.debug("Analytics streak for user {} computed in {} ms", user.getId(), durationMs);

        return new StreakResponse(res.currentStreak(), res.longestStreak(), dayDtos);
    }
}

