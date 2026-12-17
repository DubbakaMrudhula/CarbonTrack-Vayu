package com.sustainability.admin.service;

import com.sustainability.activity.dto.ActivityResponse;
import com.sustainability.activity.entity.ActivityLog;
import com.sustainability.activity.mapper.ActivityMapper;
import com.sustainability.activity.repository.ActivityLogRepository;
import com.sustainability.admin.dto.AdminPlatformAnalyticsResponse;
import com.sustainability.admin.dto.AdminUserAnalyticsResponse;
import com.sustainability.admin.dto.AdminUserResponse;
import com.sustainability.analytics.dto.AnalyticsTotalsResponse;
import com.sustainability.analytics.dto.AnalyticsTrendResponse;
import com.sustainability.analytics.dto.CategoryDelta;
import com.sustainability.analytics.dto.PeriodCompareResponse;
import com.sustainability.analytics.dto.StreakResponse;
import com.sustainability.analytics.dto.TrendBucket;
import com.sustainability.analytics.repository.AnalyticsRepository;
import com.sustainability.analytics.service.StreakCalculator;
import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.emission.entity.EmissionFactor;
import com.sustainability.emission.repository.EmissionFactorRepository;
import com.sustainability.exception.ResourceNotFoundException;
import com.sustainability.user.entity.Role;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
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
public class AdminAnalyticsService {

    private final UserRepository userRepository;
    private final AnalyticsRepository analyticsRepository;
    private final ActivityLogRepository activityLogRepository;
    private final EmissionFactorRepository emissionFactorRepository;
    private final ActivityMapper activityMapper;
    private final StreakCalculator streakCalculator = new StreakCalculator();

    public AdminAnalyticsService(
        UserRepository userRepository,
        AnalyticsRepository analyticsRepository,
        ActivityLogRepository activityLogRepository,
        EmissionFactorRepository emissionFactorRepository,
        ActivityMapper activityMapper
    ) {
        this.userRepository = userRepository;
        this.analyticsRepository = analyticsRepository;
        this.activityLogRepository = activityLogRepository;
        this.emissionFactorRepository = emissionFactorRepository;
        this.activityMapper = activityMapper;
    }

    public AdminUserAnalyticsResponse getUserAnalytics(
        Long userId,
        LocalDate from,
        LocalDate to,
        String granularity,
        ActivityCategory category,
        int page,
        int size
    ) {
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));

        LocalDate resolvedTo = (to != null) ? to : LocalDate.now();
        LocalDate resolvedFrom = (from != null) ? from : resolvedTo.minusDays(29);
        long spanDays = validateDateRange(resolvedFrom, resolvedTo);

        long totalUserActivities = activityLogRepository.countByUserId(user.getId());
        AdminUserResponse userDto = AdminUserResponse.builder()
            .id(user.getId())
            .name(user.getName())
            .email(user.getEmail())
            .role(user.getRole())
            .enabled(user.isEnabled())
            .createdAt(user.getCreatedAt())
            .activityCount(totalUserActivities)
            .build();

        AnalyticsTotalsResponse totals = buildTotalsResponse(
            analyticsRepository.findCategoryTotals(user.getId(), resolvedFrom, resolvedTo),
            resolvedFrom,
            resolvedTo
        );
        AnalyticsTrendResponse trend = buildTrendResponse(
            analyticsRepository.findDailyCategoryAggregates(user.getId(), resolvedFrom, resolvedTo),
            granularity,
            resolvedFrom,
            resolvedTo
        );
        String comparePeriod = spanDays <= 7 ? "WEEK" : "MONTH";
        PeriodCompareResponse periodCompare = computePeriodCompare(user.getId(), comparePeriod, resolvedTo);
        StreakResponse streak = computeStreak(user.getId(), resolvedTo);

        PageRequest pageable = PageRequest.of(Math.max(0, page), Math.min(Math.max(1, size), 50));
        Page<ActivityLog> activityPage = activityLogRepository.findFilteredActivities(
            user.getId(),
            category,
            resolvedFrom,
            resolvedTo,
            pageable
        );
        List<ActivityResponse> activities = activityPage.getContent().stream()
            .map(activityMapper::toResponse)
            .toList();

        return new AdminUserAnalyticsResponse(
            userDto,
            totals,
            trend,
            periodCompare,
            streak,
            activities,
            activityPage.getTotalElements()
        );
    }

    public AdminPlatformAnalyticsResponse getPlatformAnalytics(
        LocalDate from,
        LocalDate to,
        String granularity
    ) {
        LocalDate resolvedTo = (to != null) ? to : LocalDate.now();
        LocalDate resolvedFrom = (from != null) ? from : resolvedTo.minusDays(29);
        long spanDays = validateDateRange(resolvedFrom, resolvedTo);

        long totalRegisteredUsers = userRepository.countByRole(Role.USER);
        long activeContributors = analyticsRepository.countPlatformDistinctContributors(resolvedFrom, resolvedTo);

        List<Object[]> categoryRows = analyticsRepository.findPlatformCategoryTotals(resolvedFrom, resolvedTo);
        Map<ActivityCategory, Long> categoryCounts = new EnumMap<>(ActivityCategory.class);
        for (ActivityCategory cat : ActivityCategory.values()) {
            categoryCounts.put(cat, 0L);
        }
        for (Object[] row : categoryRows) {
            ActivityCategory cat = (ActivityCategory) row[0];
            long count = ((Number) row[2]).longValue();
            if (cat != null) {
                categoryCounts.put(cat, count);
            }
        }

        AnalyticsTotalsResponse totals = buildTotalsResponse(categoryRows, resolvedFrom, resolvedTo);
        AnalyticsTrendResponse trend = buildTrendResponse(
            analyticsRepository.findPlatformDailyCategoryAggregates(resolvedFrom, resolvedTo),
            granularity,
            resolvedFrom,
            resolvedTo
        );

        String comparePeriod = spanDays <= 7 ? "WEEK" : "MONTH";
        PeriodCompareResponse periodCompare = computePlatformPeriodCompare(comparePeriod, resolvedTo);

        List<Object[]> topRows = analyticsRepository.findPlatformTopActivityTypes(
            resolvedFrom,
            resolvedTo,
            PageRequest.of(0, 8)
        );
        List<AdminPlatformAnalyticsResponse.TopActivityAggregateDto> topActivities = new ArrayList<>();
        for (Object[] row : topRows) {
            String activityType = (String) row[0];
            String displayName = (String) row[1];
            ActivityCategory cat = (ActivityCategory) row[2];
            long count = ((Number) row[3]).longValue();
            BigDecimal sum = row[4] != null
                ? ((BigDecimal) row[4]).setScale(4, RoundingMode.HALF_UP)
                : BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP);
            topActivities.add(new AdminPlatformAnalyticsResponse.TopActivityAggregateDto(
                activityType,
                displayName,
                cat,
                count,
                sum
            ));
        }

        return new AdminPlatformAnalyticsResponse(
            resolvedFrom,
            resolvedTo,
            totalRegisteredUsers,
            activeContributors,
            totals,
            categoryCounts,
            trend,
            periodCompare,
            topActivities
        );
    }

    private long validateDateRange(LocalDate from, LocalDate to) {
        if (from.isAfter(to)) {
            throw new IllegalArgumentException("From date cannot be after to date");
        }
        long spanDays = ChronoUnit.DAYS.between(from, to) + 1;
        if (spanDays > 366) {
            throw new IllegalArgumentException("Date range cannot exceed 366 days");
        }
        return spanDays;
    }

    private AnalyticsTotalsResponse buildTotalsResponse(List<Object[]> rows, LocalDate from, LocalDate to) {

        Map<ActivityCategory, BigDecimal> perCategoryTotals = new EnumMap<>(ActivityCategory.class);
        for (ActivityCategory cat : ActivityCategory.values()) {
            perCategoryTotals.put(cat, BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP));
        }

        BigDecimal totalKgCo2e = BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP);
        long totalCount = 0;

        for (Object[] row : rows) {
            ActivityCategory cat = (ActivityCategory) row[0];
            BigDecimal catTotal = (BigDecimal) row[1];
            long count = ((Number) row[2]).longValue();

            if (catTotal != null) {
                catTotal = catTotal.setScale(4, RoundingMode.HALF_UP);
                perCategoryTotals.put(cat, catTotal);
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

    private AnalyticsTrendResponse buildTrendResponse(
        List<Object[]> rows,
        String granularity,
        LocalDate from,
        LocalDate to
    ) {
        String gran = (granularity != null) ? granularity.toUpperCase() : "DAILY";
        if (!gran.equals("DAILY") && !gran.equals("WEEKLY") && !gran.equals("MONTHLY")) {
            gran = "DAILY";
        }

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

                buckets.add(new TrendBucket(weekStart.toString(), bucketStart, bucketEnd, bucketTotal.setScale(4, RoundingMode.HALF_UP), catTotals));
                weekStart = weekStart.plusWeeks(1);
            }
        } else {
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

        return new AnalyticsTrendResponse(gran, from, to, buckets);
    }

    private PeriodCompareResponse computePeriodCompare(Long userId, String period, LocalDate date) {
        LocalDate[] bounds = resolveCompareWindowBounds(period, date);
        String p = (period != null && "MONTH".equalsIgnoreCase(period)) ? "MONTH" : "WEEK";
        List<Object[]> curRows = analyticsRepository.findCategoryTotals(userId, bounds[0], bounds[1]);
        List<Object[]> prevRows = analyticsRepository.findCategoryTotals(userId, bounds[2], bounds[3]);
        return buildPeriodCompareResponse(p, bounds[0], bounds[1], bounds[2], bounds[3], curRows, prevRows);
    }

    private PeriodCompareResponse computePlatformPeriodCompare(String period, LocalDate date) {
        LocalDate[] bounds = resolveCompareWindowBounds(period, date);
        String p = (period != null && "MONTH".equalsIgnoreCase(period)) ? "MONTH" : "WEEK";
        List<Object[]> curRows = analyticsRepository.findPlatformCategoryTotals(bounds[0], bounds[1]);
        List<Object[]> prevRows = analyticsRepository.findPlatformCategoryTotals(bounds[2], bounds[3]);
        return buildPeriodCompareResponse(p, bounds[0], bounds[1], bounds[2], bounds[3], curRows, prevRows);
    }

    private LocalDate[] resolveCompareWindowBounds(String period, LocalDate date) {
        if (period != null && "MONTH".equalsIgnoreCase(period)) {
            LocalDate curStart = date.with(TemporalAdjusters.firstDayOfMonth());
            LocalDate curEnd = date.with(TemporalAdjusters.lastDayOfMonth());
            LocalDate prevStart = curStart.minusMonths(1);
            LocalDate prevEnd = prevStart.with(TemporalAdjusters.lastDayOfMonth());
            return new LocalDate[] { curStart, curEnd, prevStart, prevEnd };
        }
        LocalDate curStart = date.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        LocalDate curEnd = curStart.plusDays(6);
        LocalDate prevStart = curStart.minusWeeks(1);
        LocalDate prevEnd = prevStart.plusDays(6);
        return new LocalDate[] { curStart, curEnd, prevStart, prevEnd };
    }

    private PeriodCompareResponse buildPeriodCompareResponse(
        String p,
        LocalDate curStart,
        LocalDate curEnd,
        LocalDate prevStart,
        LocalDate prevEnd,
        List<Object[]> curRows,
        List<Object[]> prevRows
    ) {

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

    private StreakResponse computeStreak(Long userId, LocalDate date) {
        List<LocalDate> allDates = analyticsRepository.findAllHistoricalLogDates(userId);
        LocalDate start28 = date.minusDays(27);
        List<Object[]> dailyRows = analyticsRepository.findDailyTotals(userId, start28, date);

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

        return new StreakResponse(res.currentStreak(), res.longestStreak(), dayDtos);
    }
}
