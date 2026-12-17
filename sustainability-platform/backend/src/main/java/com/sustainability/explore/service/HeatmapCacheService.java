package com.sustainability.explore.service;

import com.sustainability.activity.entity.ActivityLog;
import com.sustainability.activity.repository.ActivityLogRepository;
import com.sustainability.analytics.listener.AnalyticsCacheEvictionListener;
import com.sustainability.explore.dto.ExploreDtos.HeatmapDayDto;
import com.sustainability.explore.dto.ExploreDtos.HeatmapResponse;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

@Service
public class HeatmapCacheService {

    private final ActivityLogRepository activityLogRepository;

    public HeatmapCacheService(ActivityLogRepository activityLogRepository) {
        this.activityLogRepository = activityLogRepository;
    }

    @Transactional(readOnly = true)
    @Cacheable(value = AnalyticsCacheEvictionListener.CACHE_HEATMAP, key = "#userId + '-' + #year")
    public HeatmapResponse computeHeatmap(Long userId, int year, int regYear, int currentYear) {
        LocalDate start = LocalDate.of(year, 1, 1);
        LocalDate end = LocalDate.of(year, 12, 31);
        List<ActivityLog> logs = activityLogRepository
            .findByUserIdAndLogDateBetweenOrderByLogDateAscIdAsc(userId, start, end);

        Map<LocalDate, DayAcc> byDay = new TreeMap<>();
        BigDecimal yearTotal = BigDecimal.ZERO;
        for (ActivityLog l : logs) {
            BigDecimal kg = l.getEmissionKgCo2e() != null ? l.getEmissionKgCo2e() : BigDecimal.ZERO;
            yearTotal = yearTotal.add(kg);
            byDay.computeIfAbsent(l.getLogDate(), k -> new DayAcc()).add(kg);
        }

        List<HeatmapDayDto> days = new ArrayList<>(byDay.size());
        List<BigDecimal> nonZeroTotals = new ArrayList<>();
        for (Map.Entry<LocalDate, DayAcc> entry : byDay.entrySet()) {
            BigDecimal rounded = entry.getValue().totalKg.setScale(4, RoundingMode.HALF_UP);
            days.add(new HeatmapDayDto(entry.getKey(), rounded, entry.getValue().count));
            if (rounded.compareTo(BigDecimal.ZERO) > 0) {
                nonZeroTotals.add(rounded);
            }
        }

        List<BigDecimal> quartiles = computeQuartiles(nonZeroTotals);
        return new HeatmapResponse(
            year,
            regYear,
            currentYear,
            yearTotal.setScale(4, RoundingMode.HALF_UP),
            byDay.size(),
            quartiles,
            days
        );
    }

    public static List<BigDecimal> computeQuartiles(List<BigDecimal> nonZeroTotals) {
        if (nonZeroTotals == null || nonZeroTotals.isEmpty()) {
            return List.of(BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO);
        }
        List<BigDecimal> sorted = nonZeroTotals.stream()
            .sorted(Comparator.naturalOrder())
            .toList();
        int n = sorted.size();
        return List.of(
            percentile(sorted, n, 0.25),
            percentile(sorted, n, 0.50),
            percentile(sorted, n, 0.75),
            percentile(sorted, n, 1.00)
        );
    }

    private static BigDecimal percentile(List<BigDecimal> sorted, int n, double p) {
        int idx = (int) Math.ceil(p * n) - 1;
        idx = Math.max(0, Math.min(n - 1, idx));
        return sorted.get(idx).setScale(4, RoundingMode.HALF_UP);
    }

    private static final class DayAcc {
        BigDecimal totalKg = BigDecimal.ZERO;
        int count = 0;

        void add(BigDecimal kg) {
            totalKg = totalKg.add(kg);
            count++;
        }
    }
}
