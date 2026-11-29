package com.sustainability.leaderboard.service;

import com.sustainability.analytics.listener.AnalyticsCacheEvictionListener;
import com.sustainability.analytics.repository.AnalyticsRepository;
import com.sustainability.badge.entity.UserBadge;
import com.sustainability.badge.repository.UserBadgeRepository;
import com.sustainability.community.dto.HabitDto;
import com.sustainability.community.dto.PublicBadgeDto;
import com.sustainability.community.entity.CommunityProfile;
import com.sustainability.community.repository.CommunityProfileRepository;
import com.sustainability.community.service.CommunityHabitService;
import com.sustainability.config.AppProperties;
import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.exception.ResourceNotFoundException;
import com.sustainability.leaderboard.dto.LeaderboardEntryDto;
import com.sustainability.leaderboard.dto.LeaderboardMeResponse;
import com.sustainability.leaderboard.dto.LeaderboardResponse;
import com.sustainability.leaderboard.dto.LeaderboardWindow;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
@Transactional(readOnly = true)
public class LeaderboardService {

    private final CommunityProfileRepository profileRepository;
    private final AnalyticsRepository analyticsRepository;
    private final UserBadgeRepository userBadgeRepository;
    private final UserRepository userRepository;
    private final CommunityHabitService habitService;
    private final AppProperties appProperties;
    private final LeaderboardCalculator calculator = new LeaderboardCalculator();

    public LeaderboardService(
        CommunityProfileRepository profileRepository,
        AnalyticsRepository analyticsRepository,
        UserBadgeRepository userBadgeRepository,
        UserRepository userRepository,
        CommunityHabitService habitService,
        AppProperties appProperties
    ) {
        this.profileRepository = profileRepository;
        this.analyticsRepository = analyticsRepository;
        this.userBadgeRepository = userBadgeRepository;
        this.userRepository = userRepository;
        this.habitService = habitService;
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

    public LocalDate resolveDate(LocalDate requested) {
        return requested != null ? requested : LocalDate.now(ZoneId.of(appProperties.getTimezone()));
    }

    @Cacheable(value = AnalyticsCacheEvictionListener.CACHE_LEADERBOARD_GLOBAL, key = "#window.name() + ':' + #date.toString()")
    public LeaderboardResponse getGlobalLeaderboard(LeaderboardWindow window, LocalDate date) {
        LocalDate effectiveDate = resolveDate(date);
        LeaderboardCalculator.CalculationResult calc = computeCalculation(window, effectiveDate);

        if (!calc.available()) {
            return new LeaderboardResponse(false, calc.reason(), null, window.getDays(), List.of());
        }

        List<LeaderboardEntryDto> entries = new ArrayList<>(calc.topEntries().size());
        for (LeaderboardCalculator.RankedParticipant p : calc.topEntries()) {
            List<PublicBadgeDto> badges = null;
            Integer badgeCount = null;
            if (p.showBadges()) {
                List<UserBadge> ubs = userBadgeRepository.findByUserId(p.userId());
                badgeCount = ubs.size();
                badges = ubs.stream()
                    .map(ub -> new PublicBadgeDto(
                        ub.getBadge().getCode(),
                        ub.getBadge().getName(),
                        ub.getBadge().getDescription(),
                        ub.getAwardedAt()
                    ))
                    .toList();
            }

            List<HabitDto> habits = p.showHabits() ? habitService.computeHabits(p.userId(), effectiveDate) : null;
            entries.add(new LeaderboardEntryDto(
                p.rank(),
                p.username(),
                p.avgKgPerLoggedDay(),
                p.daysLogged(),
                badgeCount,
                badges,
                p.strengths(),
                habits
            ));
        }

        return new LeaderboardResponse(true, null, calc.eligibleCount(), window.getDays(), entries);
    }

    public LeaderboardMeResponse getMyStanding(LeaderboardWindow window, LocalDate date) {
        User user = getAuthenticatedUser();
        LocalDate effectiveDate = resolveDate(date);
        int windowDays = window.getDays();
        AppProperties.Leaderboard cfg = appProperties.getLeaderboard();
        int daysNeeded = (int) Math.ceil(windowDays * cfg.getMinCoverage());

        Optional<CommunityProfile> profileOpt = profileRepository.findByUserId(user.getId());
        if (profileOpt.isEmpty() || !profileOpt.get().isLeaderboardOptIn() || profileOpt.get().getUsername() == null) {
            return new LeaderboardMeResponse(false, "NOT_OPTED_IN", null, null, null, null, 0, daysNeeded);
        }
        CommunityProfile profile = profileOpt.get();
        if (profile.isHiddenByAdmin()) {
            return new LeaderboardMeResponse(false, "HIDDEN_BY_ADMIN", null, null, null, null, 0, daysNeeded);
        }

        LocalDate from = effectiveDate.minusDays(windowDays - 1L);
        List<Object[]> dayRows = analyticsRepository.findDistinctLoggedDaysByUsers(List.of(user.getId()), from, effectiveDate);
        int daysLogged = dayRows.isEmpty() ? 0 : ((Number) dayRows.get(0)[1]).intValue();
        if (daysLogged < daysNeeded) {
            return new LeaderboardMeResponse(false, "NOT_ENOUGH_DAYS", null, null, null, null, daysLogged, daysNeeded);
        }

        List<Object[]> catRows = analyticsRepository.findLeaderboardCategoryAggregates(List.of(user.getId()), from, effectiveDate);
        BigDecimal totalKg = BigDecimal.ZERO;
        int distinctCategories = 0;
        for (Object[] row : catRows) {
            BigDecimal catKg = (BigDecimal) row[2];
            long count = ((Number) row[3]).longValue();
            if (count > 0) {
                distinctCategories++;
            }
            if (catKg != null) {
                totalKg = totalKg.add(catKg);
            }
        }
        if (distinctCategories < cfg.getMinCategories() || totalKg.compareTo(BigDecimal.ZERO) <= 0) {
            return new LeaderboardMeResponse(false, "NOT_ENOUGH_CATEGORIES", null, null, null, null, daysLogged, daysNeeded);
        }

        LeaderboardCalculator.CalculationResult calc = computeCalculation(window, effectiveDate);
        if (!calc.available()) {
            return new LeaderboardMeResponse(false, "NEEDS_MORE_PARTICIPANTS", null, null, null, null, daysLogged, daysNeeded);
        }

        LeaderboardCalculator.RankedParticipant mine = calc.allRanked().stream()
            .filter(r -> r.userId().equals(user.getId()))
            .findFirst()
            .orElse(null);

        if (mine == null) {
            return new LeaderboardMeResponse(false, "NEEDS_MORE_PARTICIPANTS", null, null, null, null, daysLogged, daysNeeded);
        }

        long higherCount = calc.allRanked().stream()
            .filter(r -> r.avgKgPerLoggedDay().compareTo(mine.avgKgPerLoggedDay()) > 0)
            .count();
        BigDecimal lowerThanPct = BigDecimal.valueOf(higherCount * 100.0 / calc.eligibleCount())
            .setScale(2, RoundingMode.HALF_UP);

        return new LeaderboardMeResponse(
            true,
            null,
            mine.rank(),
            calc.eligibleCount(),
            mine.avgKgPerLoggedDay(),
            lowerThanPct,
            mine.daysLogged(),
            daysNeeded
        );
    }

    public LeaderboardCalculator.CalculationResult computeCalculation(LeaderboardWindow window, LocalDate endDate) {
        int windowDays = window.getDays();
        LocalDate from = endDate.minusDays(windowDays - 1L);
        AppProperties.Leaderboard cfg = appProperties.getLeaderboard();

        List<CommunityProfile> visibleProfiles = profileRepository.findVisibleLeaderboardProfiles();
        if (visibleProfiles.isEmpty()) {
            return calculator.calculate(
                List.of(), windowDays, cfg.getMinCoverage(), cfg.getMinCategories(),
                cfg.getMinParticipants(), cfg.getTopSize(), cfg.getStrengthRatio()
            );
        }

        List<Long> userIds = visibleProfiles.stream().map(p -> p.getUser().getId()).toList();
        Map<Long, Integer> daysMap = new HashMap<>();
        for (Object[] row : analyticsRepository.findDistinctLoggedDaysByUsers(userIds, from, endDate)) {
            daysMap.put((Long) row[0], ((Number) row[1]).intValue());
        }

        Map<Long, Map<ActivityCategory, BigDecimal>> catKgMap = new HashMap<>();
        Map<Long, Map<ActivityCategory, Long>> catCountMap = new HashMap<>();
        for (Object[] row : analyticsRepository.findLeaderboardCategoryAggregates(userIds, from, endDate)) {
            Long uId = (Long) row[0];
            ActivityCategory cat = (ActivityCategory) row[1];
            BigDecimal sum = (BigDecimal) row[2];
            long cnt = ((Number) row[3]).longValue();
            catKgMap.computeIfAbsent(uId, k -> new EnumMap<>(ActivityCategory.class)).put(cat, sum != null ? sum : BigDecimal.ZERO);
            catCountMap.computeIfAbsent(uId, k -> new EnumMap<>(ActivityCategory.class)).put(cat, cnt);
        }

        List<LeaderboardCalculator.ParticipantInput> inputs = new ArrayList<>(visibleProfiles.size());
        for (CommunityProfile p : visibleProfiles) {
            Long uId = p.getUser().getId();
            int daysLogged = daysMap.getOrDefault(uId, 0);
            Map<ActivityCategory, BigDecimal> kgByCat = catKgMap.getOrDefault(uId, Map.of());
            Map<ActivityCategory, Long> countByCat = catCountMap.getOrDefault(uId, Map.of());
            BigDecimal totalKg = kgByCat.values().stream().reduce(BigDecimal.ZERO, BigDecimal::add);
            int distinctCats = (int) countByCat.values().stream().filter(c -> c != null && c > 0).count();

            inputs.add(new LeaderboardCalculator.ParticipantInput(
                uId,
                p.getUsername(),
                p.isShowBadges(),
                p.isShowHabits(),
                daysLogged,
                totalKg,
                distinctCats,
                kgByCat,
                countByCat
            ));
        }

        return calculator.calculate(
            inputs, windowDays, cfg.getMinCoverage(), cfg.getMinCategories(),
            cfg.getMinParticipants(), cfg.getTopSize(), cfg.getStrengthRatio()
        );
    }
}
