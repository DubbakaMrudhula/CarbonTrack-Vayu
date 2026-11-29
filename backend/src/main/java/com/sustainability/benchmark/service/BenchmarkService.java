package com.sustainability.benchmark.service;

import com.sustainability.analytics.listener.AnalyticsCacheEvictionListener;
import com.sustainability.analytics.repository.AnalyticsRepository;
import com.sustainability.benchmark.dto.BenchmarkCategoryComparison;
import com.sustainability.benchmark.dto.BenchmarkResponse;
import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.exception.ResourceNotFoundException;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collections;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
@Transactional(readOnly = true)
public class BenchmarkService {

    private final AnalyticsRepository analyticsRepository;
    private final UserRepository userRepository;
    private final PercentileCalculator percentileCalculator = new PercentileCalculator();

    @Value("${app.benchmark.min-cohort:10}")
    private int minCohort;

    public BenchmarkService(
        AnalyticsRepository analyticsRepository,
        UserRepository userRepository
    ) {
        this.analyticsRepository = analyticsRepository;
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

    public record PlatformCohortData(
        int cohortSize,
        BigDecimal overallDailyAverage,
        Map<ActivityCategory, BigDecimal> categoryDailyAverages,
        List<BigDecimal> cohortDailyAverages,
        Map<Long, Map<ActivityCategory, BigDecimal>> userCategoryMap,
        Map<Long, BigDecimal> userOverallMap
    ) {}

    @Cacheable(value = AnalyticsCacheEvictionListener.CACHE_BENCHMARK_PLATFORM, key = "#days")
    public PlatformCohortData getPlatformCohortData(int days) {
        LocalDate to = LocalDate.now();
        LocalDate from = to.minusDays(days - 1L);

        List<Object[]> rows = analyticsRepository.findCohortCategoryAggregates(from, to);

        // Group rows by userId -> total emissions per category and distinct days
        Map<Long, Map<ActivityCategory, BigDecimal>> userCategoryMap = new HashMap<>();
        Map<Long, Long> userDistinctDays = new HashMap<>();

        for (Object[] r : rows) {
            Long uId = (Long) r[0];
            ActivityCategory cat = (ActivityCategory) r[1];
            BigDecimal val = (BigDecimal) r[2];
            long dCount = ((Number) r[3]).longValue();

            userCategoryMap.computeIfAbsent(uId, k -> new EnumMap<>(ActivityCategory.class)).put(cat, val);
            userDistinctDays.merge(uId, dCount, Math::max);
        }

        // Filter cohort to users with entries on at least 3 distinct days in the window
        Set<Long> eligibleUserIds = new HashSet<>();
        for (Map.Entry<Long, Long> entry : userDistinctDays.entrySet()) {
            if (entry.getValue() >= 3) {
                eligibleUserIds.add(entry.getKey());
            }
        }

        int cohortSize = eligibleUserIds.size();
        if (cohortSize < minCohort) {
            return new PlatformCohortData(cohortSize, BigDecimal.ZERO, Collections.emptyMap(), Collections.emptyList(), Collections.emptyMap(), Collections.emptyMap());
        }

        BigDecimal daysFactor = BigDecimal.valueOf(days);
        Map<Long, BigDecimal> userOverallMap = new HashMap<>();
        List<BigDecimal> cohortDailyAverages = new ArrayList<>(cohortSize);

        Map<ActivityCategory, BigDecimal> sumCategoryTotals = new EnumMap<>(ActivityCategory.class);
        for (ActivityCategory cat : ActivityCategory.values()) {
            sumCategoryTotals.put(cat, BigDecimal.ZERO);
        }

        BigDecimal sumOverallTotals = BigDecimal.ZERO;

        for (Long uId : eligibleUserIds) {
            Map<ActivityCategory, BigDecimal> catTotals = userCategoryMap.getOrDefault(uId, Collections.emptyMap());
            BigDecimal userTotal = BigDecimal.ZERO;

            for (ActivityCategory cat : ActivityCategory.values()) {
                BigDecimal catVal = catTotals.getOrDefault(cat, BigDecimal.ZERO);
                userTotal = userTotal.add(catVal);
                sumCategoryTotals.put(cat, sumCategoryTotals.get(cat).add(catVal));
            }

            BigDecimal userDailyAvg = userTotal.divide(daysFactor, 4, RoundingMode.HALF_UP);
            userOverallMap.put(uId, userDailyAvg);
            cohortDailyAverages.add(userDailyAvg);
            sumOverallTotals = sumOverallTotals.add(userTotal);
        }

        BigDecimal platformOverallAvg = sumOverallTotals
            .divide(daysFactor.multiply(BigDecimal.valueOf(cohortSize)), 4, RoundingMode.HALF_UP);

        Map<ActivityCategory, BigDecimal> platformCatAverages = new EnumMap<>(ActivityCategory.class);
        for (ActivityCategory cat : ActivityCategory.values()) {
            BigDecimal catSum = sumCategoryTotals.get(cat);
            BigDecimal catAvg = catSum.divide(daysFactor.multiply(BigDecimal.valueOf(cohortSize)), 4, RoundingMode.HALF_UP);
            platformCatAverages.put(cat, catAvg);
        }

        return new PlatformCohortData(
            cohortSize,
            platformOverallAvg,
            platformCatAverages,
            cohortDailyAverages,
            userCategoryMap,
            userOverallMap
        );
    }

    public BenchmarkResponse getBenchmark(int days) {
        if (days < 7 || days > 90) {
            throw new IllegalArgumentException("Days parameter must be between 7 and 90");
        }

        User user = getAuthenticatedUser();
        LocalDate to = LocalDate.now();
        LocalDate from = to.minusDays(days - 1L);

        // Check if requesting user meets eligibility (at least 3 distinct days logged in window)
        List<LocalDate> userLogDates = analyticsRepository.findDistinctLogDates(user.getId(), from, to);
        if (userLogDates.size() < 3) {
            return new BenchmarkResponse(
                false,
                "Comparison needs activity on at least 3 distinct days in this period.",
                days,
                null,
                null,
                null,
                null,
                null
            );
        }

        PlatformCohortData cohortData = getPlatformCohortData(days);
        if (cohortData.cohortSize() < minCohort) {
            return new BenchmarkResponse(
                false,
                "Comparison needs at least " + minCohort + " users with recent activity.",
                days,
                null,
                null,
                null,
                null,
                null
            );
        }

        // Calculate requesting user's numbers
        BigDecimal daysFactor = BigDecimal.valueOf(days);
        List<Object[]> userRows = analyticsRepository.findCategoryTotals(user.getId(), from, to);

        Map<ActivityCategory, BigDecimal> userCatTotals = new EnumMap<>(ActivityCategory.class);
        BigDecimal userTotal = BigDecimal.ZERO;

        for (Object[] r : userRows) {
            ActivityCategory cat = (ActivityCategory) r[0];
            BigDecimal val = (BigDecimal) r[1];
            if (val != null) {
                userCatTotals.put(cat, val);
                userTotal = userTotal.add(val);
            }
        }

        BigDecimal userDailyAvg = userTotal.divide(daysFactor, 4, RoundingMode.HALF_UP);

        BigDecimal lowerThanPct = percentileCalculator.calculateLowerThanPct(
            userDailyAvg,
            cohortData.cohortDailyAverages()
        );

        List<BenchmarkCategoryComparison> categoryComparisons = new ArrayList<>();
        for (ActivityCategory cat : ActivityCategory.values()) {
            BigDecimal uCatVal = userCatTotals.getOrDefault(cat, BigDecimal.ZERO)
                .divide(daysFactor, 4, RoundingMode.HALF_UP);
            BigDecimal pCatVal = cohortData.categoryDailyAverages().getOrDefault(cat, BigDecimal.ZERO);
            categoryComparisons.add(new BenchmarkCategoryComparison(cat, uCatVal, pCatVal));
        }

        return new BenchmarkResponse(
            true,
            null,
            days,
            cohortData.cohortSize(),
            userDailyAvg,
            cohortData.overallDailyAverage(),
            lowerThanPct,
            categoryComparisons
        );
    }
}
