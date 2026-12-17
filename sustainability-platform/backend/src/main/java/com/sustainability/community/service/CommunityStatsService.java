package com.sustainability.community.service;

import com.sustainability.analytics.listener.AnalyticsCacheEvictionListener;
import com.sustainability.analytics.repository.AnalyticsRepository;
import com.sustainability.community.dto.CommunityStatsResponse;
import com.sustainability.community.dto.ModeGroupShareDto;
import com.sustainability.config.AppProperties;
import com.sustainability.emission.entity.ActivityCategory;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
@Transactional(readOnly = true)
public class CommunityStatsService {

    private final AnalyticsRepository analyticsRepository;
    private final AppProperties appProperties;

    public CommunityStatsService(
        AnalyticsRepository analyticsRepository,
        AppProperties appProperties
    ) {
        this.analyticsRepository = analyticsRepository;
        this.appProperties = appProperties;
    }

    public LocalDate resolveDate(LocalDate date) {
        return date != null ? date : LocalDate.now(ZoneId.of(appProperties.getTimezone()));
    }

    @Cacheable(value = AnalyticsCacheEvictionListener.CACHE_COMMUNITY_STATS, key = "#days + ':' + #effectiveDate.toString()")
    public CommunityStatsResponse getCommunityStats(int days, LocalDate effectiveDate) {
        if (days < 7 || days > 90) {
            throw new IllegalArgumentException("Days parameter must be between 7 and 90");
        }

        LocalDate from = effectiveDate.minusDays(days - 1L);
        List<Object[]> rows = analyticsRepository.findCohortCategoryAggregates(from, effectiveDate);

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

        Set<Long> eligibleUsers = new HashSet<>();
        for (Map.Entry<Long, Long> entry : userDistinctDays.entrySet()) {
            if (entry.getValue() >= 3) {
                eligibleUsers.add(entry.getKey());
            }
        }

        int minCohort = appProperties.getCommunity().getMinCohort();
        if (eligibleUsers.size() < minCohort) {
            return new CommunityStatsResponse(false, "NEEDS_MORE_PARTICIPANTS", null, null, null, List.of());
        }

        BigDecimal daysFactor = BigDecimal.valueOf(days);
        BigDecimal cohortFactor = BigDecimal.valueOf(eligibleUsers.size());
        Map<ActivityCategory, BigDecimal> catSums = new EnumMap<>(ActivityCategory.class);
        for (ActivityCategory cat : ActivityCategory.values()) {
            catSums.put(cat, BigDecimal.ZERO);
        }
        BigDecimal totalSum = BigDecimal.ZERO;

        for (Long uId : eligibleUsers) {
            Map<ActivityCategory, BigDecimal> uCats = userCategoryMap.getOrDefault(uId, Map.of());
            for (ActivityCategory cat : ActivityCategory.values()) {
                BigDecimal val = uCats.getOrDefault(cat, BigDecimal.ZERO);
                catSums.put(cat, catSums.get(cat).add(val));
                totalSum = totalSum.add(val);
            }
        }

        BigDecimal divisor = daysFactor.multiply(cohortFactor);
        BigDecimal overallDailyAvg = totalSum.divide(divisor, 4, RoundingMode.HALF_UP);
        Map<ActivityCategory, BigDecimal> categoryAvgs = new EnumMap<>(ActivityCategory.class);
        for (ActivityCategory cat : ActivityCategory.values()) {
            categoryAvgs.put(cat, catSums.get(cat).divide(divisor, 4, RoundingMode.HALF_UP));
        }

        List<Object[]> modeRows = analyticsRepository.findCohortModeGroupCounts(eligibleUsers, from, effectiveDate);
        long totalModeEntries = modeRows.stream().mapToLong(r -> ((Number) r[1]).longValue()).sum();
        List<ModeGroupShareDto> topModeGroups = new ArrayList<>();
        if (totalModeEntries > 0) {
            for (int i = 0; i < Math.min(5, modeRows.size()); i++) {
                String group = (String) modeRows.get(i)[0];
                long cnt = ((Number) modeRows.get(i)[1]).longValue();
                BigDecimal share = BigDecimal.valueOf(cnt * 100.0 / totalModeEntries).setScale(2, RoundingMode.HALF_UP);
                topModeGroups.add(new ModeGroupShareDto(group, share));
            }
        }

        return new CommunityStatsResponse(
            true,
            null,
            eligibleUsers.size(),
            overallDailyAvg,
            categoryAvgs,
            topModeGroups
        );
    }
}
