package com.sustainability.explore.service;

import com.sustainability.activity.entity.ActivityLog;
import com.sustainability.activity.repository.ActivityLogRepository;
import com.sustainability.config.AppProperties;
import com.sustainability.emission.entity.EmissionFactor;
import com.sustainability.exception.ResourceNotFoundException;
import com.sustainability.explore.dto.ExploreDtos.BudgetTodayResponse;
import com.sustainability.explore.dto.ExploreDtos.DayReplayEntryDto;
import com.sustainability.explore.dto.ExploreDtos.DayReplayResponse;
import com.sustainability.explore.dto.ExploreDtos.GardenCellDto;
import com.sustainability.explore.dto.ExploreDtos.GardenResponse;
import com.sustainability.explore.dto.ExploreDtos.HeatmapResponse;
import com.sustainability.goal.entity.Goal;
import com.sustainability.goal.service.GoalService;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
public class ExploreService {

    private static final DateTimeFormatter HH_MM = DateTimeFormatter.ofPattern("HH:mm");

    private final UserRepository userRepository;
    private final ActivityLogRepository activityLogRepository;
    private final GoalService goalService;
    private final HeatmapCacheService heatmapCacheService;
    private final AppProperties appProperties;
    private final GardenCalculator gardenCalculator = new GardenCalculator();

    public ExploreService(
        UserRepository userRepository,
        ActivityLogRepository activityLogRepository,
        GoalService goalService,
        HeatmapCacheService heatmapCacheService,
        AppProperties appProperties
    ) {
        this.userRepository = userRepository;
        this.activityLogRepository = activityLogRepository;
        this.goalService = goalService;
        this.heatmapCacheService = heatmapCacheService;
        this.appProperties = appProperties;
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

    private LocalDate todayInZone() {
        return LocalDate.now(ZoneId.of(appProperties.getTimezone()));
    }

    public HeatmapResponse getHeatmap(Integer yearParam) {
        User user = getAuthenticatedUser();
        ZoneId zone = ZoneId.of(appProperties.getTimezone());
        int currentYear = LocalDate.now(zone).getYear();
        int regYear = user.getCreatedAt() != null
            ? user.getCreatedAt().atZone(zone).toLocalDate().getYear()
            : currentYear;
        int targetYear = yearParam != null ? yearParam : currentYear;
        if (targetYear < regYear || targetYear > currentYear) {
            throw new IllegalArgumentException("Year must be between " + regYear + " and " + currentYear + ".");
        }
        return heatmapCacheService.computeHeatmap(user.getId(), targetYear, regYear, currentYear);
    }

    @Transactional(readOnly = true)
    public DayReplayResponse getDayReplay(LocalDate dateParam) {
        User user = getAuthenticatedUser();
        LocalDate today = todayInZone();
        LocalDate targetDate = dateParam != null ? dateParam : today;
        if (targetDate.isAfter(today)) {
            throw new IllegalArgumentException("Date cannot be in the future.");
        }
        List<ActivityLog> logs = activityLogRepository
            .findByUserIdAndLogDateBetweenOrderByLogDateAscIdAsc(user.getId(), targetDate, targetDate);

        List<ActivityLog> sorted = logs.stream()
            .sorted(Comparator.comparing(ActivityLog::getTimeOfDay, Comparator.nullsLast(Comparator.naturalOrder()))
                .thenComparing(ActivityLog::getId))
            .toList();

        BigDecimal total = BigDecimal.ZERO;
        List<DayReplayEntryDto> entries = new java.util.ArrayList<>(sorted.size());
        for (ActivityLog l : sorted) {
            BigDecimal kg = l.getEmissionKgCo2e() != null ? l.getEmissionKgCo2e() : BigDecimal.ZERO;
            total = total.add(kg);
            EmissionFactor f = l.getEmissionFactor();
            entries.add(new DayReplayEntryDto(
                l.getId(),
                f != null && f.getDisplayName() != null ? f.getDisplayName() : l.getActivityType(),
                f != null ? f.getDisplayNameHi() : null,
                f != null ? f.getDisplayNameTe() : null,
                l.getActivityType(),
                l.getCategory(),
                kg.setScale(4, RoundingMode.HALF_UP),
                l.getQuantity(),
                l.getUnit(),
                l.getTimeOfDay() != null ? l.getTimeOfDay().format(HH_MM) : null
            ));
        }

        return new DayReplayResponse(targetDate, total.setScale(4, RoundingMode.HALF_UP), entries);
    }

    @Transactional
    public GardenResponse getGarden(LocalDate dateParam) {
        User user = getAuthenticatedUser();
        LocalDate today = todayInZone();
        LocalDate endDate = dateParam != null ? dateParam : today;
        if (endDate.isAfter(today)) {
            throw new IllegalArgumentException("Date cannot be in the future.");
        }

        AppProperties.Garden cfg = appProperties.getGarden();
        Optional<Goal> activeGoal = goalService.findActiveGoalForUser(user.getId(), today);

        String refSource;
        BigDecimal refKg;
        if (activeGoal.isPresent() && activeGoal.get().getTargetDailyKg() != null
            && activeGoal.get().getTargetDailyKg().compareTo(BigDecimal.ZERO) > 0) {
            refSource = "GOAL";
            refKg = activeGoal.get().getTargetDailyKg().setScale(4, RoundingMode.HALF_UP);
        } else {
            LocalDate histStart = endDate.minusDays(cfg.getReferenceWindowDays());
            LocalDate histEnd = endDate.minusDays(1);
            List<ActivityLog> histLogs = activityLogRepository
                .findByUserIdAndLogDateBetweenOrderByLogDateAscIdAsc(user.getId(), histStart, histEnd);
            Map<LocalDate, BigDecimal> histDays = new HashMap<>();
            BigDecimal histTotal = BigDecimal.ZERO;
            for (ActivityLog l : histLogs) {
                BigDecimal kg = l.getEmissionKgCo2e() != null ? l.getEmissionKgCo2e() : BigDecimal.ZERO;
                histTotal = histTotal.add(kg);
                histDays.merge(l.getLogDate(), kg, BigDecimal::add);
            }
            if (histDays.size() < cfg.getReferenceMinDays() || histTotal.compareTo(BigDecimal.ZERO) <= 0) {
                return new GardenResponse(false, "NOT_ENOUGH_ACTIVITY", endDate, null, null, List.of());
            }
            refSource = "OWN_AVERAGE";
            refKg = histTotal.divide(BigDecimal.valueOf(histDays.size()), 4, RoundingMode.HALF_UP);
        }

        int days = Math.max(1, cfg.getDays());
        LocalDate windowStart = endDate.minusDays(days - 1L);
        List<ActivityLog> logs = activityLogRepository
            .findByUserIdAndLogDateBetweenOrderByLogDateAscIdAsc(user.getId(), windowStart, endDate);

        Map<LocalDate, BigDecimal> dailyMap = new HashMap<>();
        for (ActivityLog l : logs) {
            BigDecimal kg = l.getEmissionKgCo2e() != null ? l.getEmissionKgCo2e() : BigDecimal.ZERO;
            dailyMap.merge(l.getLogDate(), kg, BigDecimal::add);
        }

        List<GardenCellDto> cells = gardenCalculator.calculateCells(endDate, days, dailyMap, refKg, cfg.getSteadyMaxRatio());
        return new GardenResponse(true, null, endDate, refSource, refKg, cells);
    }

    @Transactional
    public BudgetTodayResponse getBudgetToday(LocalDate dateParam) {
        User user = getAuthenticatedUser();
        LocalDate today = todayInZone();
        LocalDate targetDate = dateParam != null ? dateParam : today;
        if (targetDate.isAfter(today)) {
            throw new IllegalArgumentException("Date cannot be in the future.");
        }

        Optional<Goal> activeGoal = goalService.findActiveGoalForUser(user.getId(), today);
        if (activeGoal.isEmpty() || activeGoal.get().getTargetDailyKg() == null) {
            return new BudgetTodayResponse(false, "NO_ACTIVE_GOAL", targetDate, null, null, null, null);
        }

        BigDecimal targetDaily = activeGoal.get().getTargetDailyKg().setScale(4, RoundingMode.HALF_UP);
        BigDecimal todaySum = activityLogRepository.sumEmissionsByUserIdAndDate(user.getId(), targetDate);
        BigDecimal todayKg = (todaySum != null ? todaySum : BigDecimal.ZERO).setScale(4, RoundingMode.HALF_UP);
        BigDecimal diff = targetDaily.subtract(todayKg);
        BigDecimal remaining = diff.compareTo(BigDecimal.ZERO) >= 0 ? diff : BigDecimal.ZERO;
        BigDecimal over = diff.compareTo(BigDecimal.ZERO) < 0 ? diff.abs() : BigDecimal.ZERO;

        return new BudgetTodayResponse(
            true, null, targetDate, targetDaily, todayKg,
            remaining.setScale(4, RoundingMode.HALF_UP),
            over.setScale(4, RoundingMode.HALF_UP)
        );
    }
}
