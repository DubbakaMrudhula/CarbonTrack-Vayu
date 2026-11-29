package com.sustainability.badge;

import com.sustainability.activity.event.ActivityChangeType;
import com.sustainability.activity.event.ActivityChangedEvent;
import com.sustainability.analytics.repository.AnalyticsRepository;
import com.sustainability.badge.dto.BadgeResponse;
import com.sustainability.badge.entity.Badge;
import com.sustainability.badge.entity.UserBadge;
import com.sustainability.badge.repository.BadgeRepository;
import com.sustainability.badge.repository.UserBadgeRepository;
import com.sustainability.badge.service.BadgeService;
import com.sustainability.goal.dto.GoalProgressResponse;
import com.sustainability.goal.entity.Goal;
import com.sustainability.goal.entity.GoalStatus;
import com.sustainability.goal.listener.GoalEvaluationListener;
import com.sustainability.goal.repository.GoalRepository;
import com.sustainability.goal.service.GoalService;
import com.sustainability.notification.entity.NotificationType;
import com.sustainability.notification.service.NotificationService;
import com.sustainability.recommendation.dto.RecommendationsResponse;
import com.sustainability.recommendation.service.RecommendationService;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class BadgeAndGoalInstantTest {

    @Mock
    private BadgeRepository badgeRepository;
    @Mock
    private UserBadgeRepository userBadgeRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private GoalRepository goalRepository;
    @Mock
    private AnalyticsRepository analyticsRepository;
    @Mock
    private NotificationService notificationService;
    @Mock
    private GoalService goalService;
    @Mock
    private RecommendationService recommendationService;

    private BadgeService badgeService;
    private GoalEvaluationListener goalEvaluationListener;
    private User user;
    private Badge firstActivityBadge;

    @BeforeEach
    void setUp() {
        badgeService = new BadgeService(
            badgeRepository,
            userBadgeRepository,
            userRepository,
            goalRepository,
            analyticsRepository,
            notificationService
        );
        goalEvaluationListener = new GoalEvaluationListener(
            goalRepository,
            goalService,
            notificationService,
            recommendationService,
            userRepository
        );

        user = User.builder()
            .id(101L)
            .name("Mentor Demo")
            .email("mentor@vayu.test")
            .build();

        firstActivityBadge = Badge.builder()
            .id(6L)
            .code("FIRST_ACTIVITY")
            .name("First Activity Logged")
            .description("Logged your first carbon-tracked activity to kick off your sustainability journey")
            .build();
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("Awards FIRST_ACTIVITY badge and sends notification immediately on Day 1 activity log")
    void awardsFirstActivityBadgeOnDayOne() {
        LocalDate today = LocalDate.now();
        when(analyticsRepository.findAllHistoricalLogDates(101L)).thenReturn(List.of(today));
        when(goalRepository.findByUserId(101L)).thenReturn(Collections.emptyList());
        when(badgeRepository.findByCode("FIRST_ACTIVITY")).thenReturn(Optional.of(firstActivityBadge));
        when(userBadgeRepository.existsByUserIdAndBadgeId(101L, 6L)).thenReturn(false);

        badgeService.evaluateBadgesForUser(user);

        verify(userBadgeRepository).save(argThat(ub ->
            ub.getUser().getId().equals(101L) && "FIRST_ACTIVITY".equals(ub.getBadge().getCode())
        ));
        verify(notificationService).createNotification(
            eq(user),
            eq(NotificationType.BADGE_EARNED),
            eq("Badge earned: First Activity Logged"),
            eq(firstActivityBadge.getDescription()),
            eq(null),
            eq("badge-earned-FIRST_ACTIVITY")
        );
        verify(badgeRepository, never()).findByCode("STREAK_7_DAYS");
    }

    @Test
    @DisplayName("getBadges backfills FIRST_ACTIVITY for existing logged activity and reports 1/1 progress")
    void getBadgesBackfillsFirstActivity() {
        LocalDate today = LocalDate.now();
        SecurityContextHolder.getContext().setAuthentication(
            new UsernamePasswordAuthenticationToken("mentor@vayu.test", null, Collections.emptyList())
        );

        when(userRepository.findByEmail("mentor@vayu.test")).thenReturn(Optional.of(user));
        when(analyticsRepository.findAllHistoricalLogDates(101L)).thenReturn(List.of(today));
        when(badgeRepository.findByCode("FIRST_ACTIVITY")).thenReturn(Optional.of(firstActivityBadge));
        when(userBadgeRepository.existsByUserIdAndBadgeId(101L, 6L)).thenReturn(false);

        Instant now = Instant.now();
        UserBadge earnedUb = UserBadge.builder()
            .id(1L)
            .user(user)
            .badge(firstActivityBadge)
            .awardedAt(now)
            .build();
        when(badgeRepository.findAll()).thenReturn(List.of(firstActivityBadge));
        when(userBadgeRepository.findByUserId(101L)).thenReturn(List.of(earnedUb));
        when(goalRepository.findByUserId(101L)).thenReturn(Collections.emptyList());

        List<BadgeResponse> badges = badgeService.getBadges();

        assertEquals(1, badges.size());
        BadgeResponse resp = badges.get(0);
        assertEquals("FIRST_ACTIVITY", resp.code());
        assertTrue(resp.earned());
        assertEquals(BigDecimal.ONE, resp.currentProgress());
        assertEquals(BigDecimal.ONE, resp.targetProgress());
    }

    @Test
    @DisplayName("GoalEvaluationListener sends Day-1 GOAL_ON_TRACK daily check-in even when status is TOO_EARLY")
    void goalListenerSendsInstantDailyOnTrackDuringTooEarly() {
        LocalDate today = LocalDate.now();
        Goal goal = Goal.builder()
            .id(55L)
            .user(user)
            .title("30-Day 10% Plan")
            .startDate(today)
            .endDate(today.plusDays(29))
            .periodDays(30)
            .targetDailyKg(new BigDecimal("9.00"))
            .status(GoalStatus.ACTIVE)
            .build();

        GoalProgressResponse tooEarlyOnTrack = new GoalProgressResponse(
            null,
            "TOO_EARLY",
            1,
            1,
            30,
            29,
            new BigDecimal("9.00"),
            new BigDecimal("4.20"),
            new BigDecimal("270.00"),
            new BigDecimal("126.00"),
            true,
            new BigDecimal("265.80"),
            new BigDecimal("9.17"),
            true,
            new BigDecimal("4.20"),
            new BigDecimal("9.00"),
            true,
            Collections.emptyList(),
            null
        );

        when(userRepository.findById(101L)).thenReturn(Optional.of(user));
        when(goalRepository.findByUserIdAndStatus(101L, GoalStatus.ACTIVE)).thenReturn(Optional.of(goal));
        when(goalService.evaluateGoalProgress(goal, today)).thenReturn(tooEarlyOnTrack);
        lenient().when(recommendationService.getRecommendations(30))
            .thenReturn(new RecommendationsResponse(30, Collections.emptyList(), null));

        goalEvaluationListener.onActivityChanged(
            new ActivityChangedEvent(101L, today, ActivityChangeType.CREATED)
        );

        verify(notificationService).createNotification(
            eq(user),
            eq(NotificationType.GOAL_ON_TRACK),
            eq("Daily goal check-in: On track today"),
            argThat(body -> body.contains("4.20 kg CO2e") && body.contains("9.00 kg CO2e")),
            eq(goal),
            eq("goal-daily-on-track-55-" + today)
        );
        verify(notificationService, never()).createNotification(
            any(), eq(NotificationType.GOAL_OVER_TARGET), any(), any(), any(), any()
        );
    }

    @Test
    @DisplayName("GoalEvaluationListener sends Day-1 GOAL_OVER_TARGET notification when today exceeds daily target despite TOO_EARLY")
    void goalListenerSendsInstantOverTargetDuringTooEarly() {
        LocalDate today = LocalDate.now();
        Goal goal = Goal.builder()
            .id(56L)
            .user(user)
            .title("30-Day 10% Plan")
            .startDate(today)
            .endDate(today.plusDays(29))
            .periodDays(30)
            .targetDailyKg(new BigDecimal("9.00"))
            .status(GoalStatus.ACTIVE)
            .build();

        GoalProgressResponse tooEarlyOverTarget = new GoalProgressResponse(
            null,
            "TOO_EARLY",
            1,
            1,
            30,
            29,
            new BigDecimal("9.00"),
            new BigDecimal("14.50"),
            new BigDecimal("270.00"),
            new BigDecimal("435.00"),
            false,
            new BigDecimal("255.50"),
            new BigDecimal("8.81"),
            true,
            new BigDecimal("14.50"),
            new BigDecimal("9.00"),
            false,
            Collections.emptyList(),
            null
        );

        when(userRepository.findById(101L)).thenReturn(Optional.of(user));
        when(goalRepository.findByUserIdAndStatus(101L, GoalStatus.ACTIVE)).thenReturn(Optional.of(goal));
        when(goalService.evaluateGoalProgress(goal, today)).thenReturn(tooEarlyOverTarget);
        lenient().when(recommendationService.getRecommendations(30))
            .thenReturn(new RecommendationsResponse(30, Collections.emptyList(), null));

        goalEvaluationListener.onActivityChanged(
            new ActivityChangedEvent(101L, today, ActivityChangeType.CREATED)
        );

        verify(notificationService).createNotification(
            eq(user),
            eq(NotificationType.GOAL_OVER_TARGET),
            eq("Daily goal target exceeded"),
            argThat(body -> body.contains("14.50 kg CO2e") && body.contains("9.00 kg CO2e")),
            eq(goal),
            eq("goal-over-target-56-" + today)
        );
        verify(notificationService, never()).createNotification(
            any(), eq(NotificationType.GOAL_ON_TRACK), any(), any(), any(), any()
        );
    }
}
