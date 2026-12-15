package com.sustainability.badge.service;

import com.sustainability.analytics.repository.AnalyticsRepository;
import com.sustainability.analytics.service.StreakCalculator;
import com.sustainability.badge.dto.BadgeResponse;
import com.sustainability.badge.entity.Badge;
import com.sustainability.badge.entity.UserBadge;
import com.sustainability.badge.repository.BadgeRepository;
import com.sustainability.badge.repository.UserBadgeRepository;
import com.sustainability.challenge.repository.UserChallengeRepository;
import com.sustainability.common.AppEmailSender;
import com.sustainability.exception.ResourceNotFoundException;
import com.sustainability.goal.entity.Goal;
import com.sustainability.goal.entity.GoalStatus;
import com.sustainability.goal.repository.GoalRepository;
import com.sustainability.notification.entity.NotificationType;
import com.sustainability.notification.service.NotificationService;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
public class BadgeService {

    private static final Logger log = LoggerFactory.getLogger(BadgeService.class);

    private final BadgeRepository badgeRepository;
    private final UserBadgeRepository userBadgeRepository;
    private final UserRepository userRepository;
    private final GoalRepository goalRepository;
    private final AnalyticsRepository analyticsRepository;
    private final NotificationService notificationService;
    private final UserChallengeRepository userChallengeRepository;
    private final AppEmailSender appEmailSender;
    private final StreakCalculator streakCalculator = new StreakCalculator();

    public BadgeService(
        BadgeRepository badgeRepository,
        UserBadgeRepository userBadgeRepository,
        UserRepository userRepository,
        GoalRepository goalRepository,
        AnalyticsRepository analyticsRepository,
        NotificationService notificationService
    ) {
        this(badgeRepository, userBadgeRepository, userRepository, goalRepository, analyticsRepository, notificationService, null, null);
    }

    public BadgeService(
        BadgeRepository badgeRepository,
        UserBadgeRepository userBadgeRepository,
        UserRepository userRepository,
        GoalRepository goalRepository,
        AnalyticsRepository analyticsRepository,
        NotificationService notificationService,
        ObjectProvider<UserChallengeRepository> userChallengeRepositoryProvider
    ) {
        this(badgeRepository, userBadgeRepository, userRepository, goalRepository, analyticsRepository, notificationService, userChallengeRepositoryProvider, null);
    }

    @Autowired
    public BadgeService(
        BadgeRepository badgeRepository,
        UserBadgeRepository userBadgeRepository,
        UserRepository userRepository,
        GoalRepository goalRepository,
        AnalyticsRepository analyticsRepository,
        NotificationService notificationService,
        ObjectProvider<UserChallengeRepository> userChallengeRepositoryProvider,
        ObjectProvider<AppEmailSender> appEmailSenderProvider
    ) {
        this.badgeRepository = badgeRepository;
        this.userBadgeRepository = userBadgeRepository;
        this.userRepository = userRepository;
        this.goalRepository = goalRepository;
        this.analyticsRepository = analyticsRepository;
        this.notificationService = notificationService;
        this.userChallengeRepository = userChallengeRepositoryProvider != null
            ? userChallengeRepositoryProvider.getIfAvailable()
            : null;
        this.appEmailSender = appEmailSenderProvider != null
            ? appEmailSenderProvider.getIfAvailable()
            : null;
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

    @Transactional
    public void evaluateBadgesForUser(User user) {
        LocalDate today = LocalDate.now();

        // 0. Instant Day-1 badge: First Activity Logged
        List<LocalDate> allDates = analyticsRepository.findAllHistoricalLogDates(user.getId());
        if (!allDates.isEmpty()) {
            awardBadgeIfEligible(user, "FIRST_ACTIVITY");
        }

        // 1. Streak 7 Days evaluation
        var streakRes = streakCalculator.calculate(today, Collections.emptyMap(), allDates);
        int highestStreak = Math.max(streakRes.currentStreak(), streakRes.longestStreak());

        if (highestStreak >= 7) {
            awardBadgeIfEligible(user, "STREAK_7_DAYS");
        }

        // 2. First Goal Achieved evaluation
        List<Goal> goals = goalRepository.findByUserId(user.getId());
        boolean hasAchievedGoal = goals.stream().anyMatch(g -> g.getStatus() == GoalStatus.ACHIEVED);
        if (hasAchievedGoal) {
            awardBadgeIfEligible(user, "FIRST_GOAL_ACHIEVED");
        }

        // 3. Cumulative Reduction (10, 25, 50 kg)
        BigDecimal totalReduction = calculateCumulativeReduction(user, goals, today);

        if (totalReduction.compareTo(new BigDecimal("10.0")) >= 0) {
            awardBadgeIfEligible(user, "REDUCTION_10_KG");
        }
        if (totalReduction.compareTo(new BigDecimal("25.0")) >= 0) {
            awardBadgeIfEligible(user, "REDUCTION_25_KG");
        }
        if (totalReduction.compareTo(new BigDecimal("50.0")) >= 0) {
            awardBadgeIfEligible(user, "REDUCTION_50_KG");
        }

        // 4. Weekly Challenges completed (1, 5)
        if (userChallengeRepository != null) {
            long completedChallenges = userChallengeRepository.countByUserIdAndStatus(user.getId(), "COMPLETED");
            if (completedChallenges >= 1) {
                awardBadgeIfEligible(user, "CHALLENGE_FIRST");
            }
            if (completedChallenges >= 5) {
                awardBadgeIfEligible(user, "CHALLENGE_FIVE");
            }
        }
    }

    @Transactional
    public boolean awardBadgeIfEligible(User user, String badgeCode) {
        Optional<Badge> badgeOpt = badgeRepository.findByCode(badgeCode);
        if (badgeOpt.isEmpty()) {
            log.warn("Badge code not found in catalog: {}", badgeCode);
            return false;
        }

        Badge badge = badgeOpt.get();
        if (userBadgeRepository.existsByUserIdAndBadgeId(user.getId(), badge.getId())) {
            return false; // Already awarded
        }

        UserBadge ub = UserBadge.builder()
            .user(user)
            .badge(badge)
            .build();

        userBadgeRepository.save(ub);
        log.info("Awarded badge '{}' to user {}", badgeCode, user.getId());

        notificationService.createNotification(
            user,
            NotificationType.BADGE_EARNED,
            "Badge earned: " + badge.getName(),
            badge.getDescription(),
            null,
            "badge-earned-" + badge.getCode()
        );

        if (appEmailSender != null) {
            try {
                appEmailSender.sendBadgeEarnedCongratsEmail(
                    user,
                    badge.getName(),
                    badge.getDescription(),
                    badge.getCode()
                );
            } catch (Exception ex) {
                log.warn("Failed to send badge congratulations email for {} to {}: {}",
                    badge.getCode(), user.getEmail(), ex.getMessage());
            }
        }

        return true;
    }

    @Transactional
    public List<BadgeResponse> getBadges() {
        User user = getAuthenticatedUser();
        LocalDate today = LocalDate.now();

        List<LocalDate> allDates = analyticsRepository.findAllHistoricalLogDates(user.getId());
        if (!allDates.isEmpty()) {
            awardBadgeIfEligible(user, "FIRST_ACTIVITY");
        }

        List<Badge> allBadges = badgeRepository.findAll();
        List<UserBadge> earnedBadges = userBadgeRepository.findByUserId(user.getId());

        Map<Long, UserBadge> earnedMap = earnedBadges.stream()
            .collect(Collectors.toMap(ub -> ub.getBadge().getId(), ub -> ub));

        // Progress calculations
        var streakRes = streakCalculator.calculate(today, Collections.emptyMap(), allDates);
        int highestStreak = Math.max(streakRes.currentStreak(), streakRes.longestStreak());

        List<Goal> goals = goalRepository.findByUserId(user.getId());
        boolean hasAchievedGoal = goals.stream().anyMatch(g -> g.getStatus() == GoalStatus.ACHIEVED);
        BigDecimal totalReduction = calculateCumulativeReduction(user, goals, today);
        long completedChallenges = userChallengeRepository != null
            ? userChallengeRepository.countByUserIdAndStatus(user.getId(), "COMPLETED")
            : 0L;

        List<BadgeResponse> responses = new ArrayList<>(allBadges.size());

        for (Badge b : allBadges) {
            boolean earned = earnedMap.containsKey(b.getId());
            var earnedAt = earned ? earnedMap.get(b.getId()).getAwardedAt() : null;

            BigDecimal currentProgress = null;
            BigDecimal targetProgress = null;
            String criteriaType;
            BigDecimal criteriaValue;

            switch (b.getCode()) {
                case "FIRST_ACTIVITY" -> {
                    targetProgress = BigDecimal.ONE;
                    currentProgress = !allDates.isEmpty() ? BigDecimal.ONE : BigDecimal.ZERO;
                    criteriaType = "FIRST_ACTIVITY";
                    criteriaValue = BigDecimal.ONE;
                }
                case "STREAK_7_DAYS" -> {
                    targetProgress = new BigDecimal("7.00");
                    currentProgress = BigDecimal.valueOf(Math.min(7, highestStreak)).setScale(2, RoundingMode.HALF_UP);
                    criteriaType = "STREAK";
                    criteriaValue = new BigDecimal("7");
                }
                case "FIRST_GOAL_ACHIEVED" -> {
                    targetProgress = BigDecimal.ONE;
                    currentProgress = hasAchievedGoal ? BigDecimal.ONE : BigDecimal.ZERO;
                    criteriaType = "FIRST_GOAL";
                    criteriaValue = BigDecimal.ONE;
                }
                case "REDUCTION_10_KG" -> {
                    targetProgress = new BigDecimal("10.00");
                    currentProgress = totalReduction.min(targetProgress).setScale(2, RoundingMode.HALF_UP);
                    criteriaType = "REDUCTION_KG";
                    criteriaValue = new BigDecimal("10");
                }
                case "REDUCTION_25_KG" -> {
                    targetProgress = new BigDecimal("25.00");
                    currentProgress = totalReduction.min(targetProgress).setScale(2, RoundingMode.HALF_UP);
                    criteriaType = "REDUCTION_KG";
                    criteriaValue = new BigDecimal("25");
                }
                case "REDUCTION_50_KG" -> {
                    targetProgress = new BigDecimal("50.00");
                    currentProgress = totalReduction.min(targetProgress).setScale(2, RoundingMode.HALF_UP);
                    criteriaType = "REDUCTION_KG";
                    criteriaValue = new BigDecimal("50");
                }
                case "CHALLENGE_FIRST" -> {
                    targetProgress = BigDecimal.ONE;
                    currentProgress = completedChallenges >= 1 ? BigDecimal.ONE : BigDecimal.ZERO;
                    criteriaType = "CHALLENGE";
                    criteriaValue = BigDecimal.ONE;
                }
                case "CHALLENGE_FIVE" -> {
                    targetProgress = new BigDecimal("5.00");
                    currentProgress = BigDecimal.valueOf(Math.min(5L, completedChallenges)).setScale(2, RoundingMode.HALF_UP);
                    criteriaType = "CHALLENGE";
                    criteriaValue = new BigDecimal("5");
                }
                default -> {
                    criteriaType = "CUSTOM";
                    criteriaValue = targetProgress != null ? targetProgress : BigDecimal.ONE;
                }
            }

            responses.add(new BadgeResponse(
                b.getId(),
                b.getCode(),
                b.getName(),
                b.getDescription(),
                earned,
                earnedAt,
                currentProgress,
                targetProgress,
                criteriaType,
                criteriaValue
            ));
        }

        return responses;
    }

    public BigDecimal calculateCumulativeReduction(User user, List<Goal> allGoals, LocalDate today) {
        if (allGoals == null || allGoals.isEmpty()) {
            return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        }

        BigDecimal cumulative = BigDecimal.ZERO;

        for (Goal g : allGoals) {
            if (g.getStatus() == GoalStatus.CANCELLED) {
                continue;
            }
            if (g.getBaselineDailyKg() == null || g.getStartDate() == null || g.getEndDate() == null) {
                continue;
            }
            if (today.isBefore(g.getStartDate())) {
                continue;
            }

            LocalDate evalDate = today.isAfter(g.getEndDate()) ? g.getEndDate() : today;
            int daysElapsed = (int) ChronoUnit.DAYS.between(g.getStartDate(), evalDate) + 1;
            int periodDays = (g.getPeriodDays() != null && g.getPeriodDays() > 0) ? g.getPeriodDays() : daysElapsed;
            if (daysElapsed > periodDays) {
                daysElapsed = periodDays;
            }

            BigDecimal baselineExpected = g.getBaselineDailyKg().multiply(BigDecimal.valueOf(daysElapsed));

            List<Object[]> rows = analyticsRepository.findCategoryTotals(user.getId(), g.getStartDate(), evalDate);
            BigDecimal actualTotal = BigDecimal.ZERO;
            for (Object[] r : rows) {
                BigDecimal val = (BigDecimal) r[1];
                if (val != null) {
                    actualTotal = actualTotal.add(val);
                }
            }

            BigDecimal diff = baselineExpected.subtract(actualTotal);
            if (diff.compareTo(BigDecimal.ZERO) > 0) {
                cumulative = cumulative.add(diff);
            }
        }

        return cumulative.setScale(2, RoundingMode.HALF_UP);
    }
}

