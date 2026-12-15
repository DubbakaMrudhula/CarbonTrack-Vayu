package com.sustainability.prompt15;

import com.sustainability.activity.entity.ActivityLog;
import com.sustainability.activity.repository.ActivityLogRepository;
import com.sustainability.analytics.repository.AnalyticsRepository;
import com.sustainability.baseline.dto.BaselineRequest;
import com.sustainability.baseline.entity.UserBaseline;
import com.sustainability.baseline.repository.UserBaselineRepository;
import com.sustainability.baseline.service.BaselineService;
import com.sustainability.challenge.entity.ChallengeTemplate;
import com.sustainability.challenge.entity.UserChallenge;
import com.sustainability.challenge.repository.ChallengeTemplateRepository;
import com.sustainability.challenge.repository.UserChallengeRepository;
import com.sustainability.challenge.service.ChallengeService;
import com.sustainability.common.RateLimiter;
import com.sustainability.config.AppProperties;
import com.sustainability.crew.dto.CrewDtos.JoinCrewRequest;
import com.sustainability.crew.entity.Crew;
import com.sustainability.crew.entity.CrewMember;
import com.sustainability.crew.repository.CrewChallengeRepository;
import com.sustainability.crew.repository.CrewMemberRepository;
import com.sustainability.crew.repository.CrewRepository;
import com.sustainability.crew.service.CrewService;
import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.emission.entity.EmissionFactor;
import com.sustainability.emission.repository.EmissionFactorRepository;
import com.sustainability.exception.ConflictException;
import com.sustainability.exception.ResourceNotFoundException;
import com.sustainability.exception.TooManyRequestsException;
import com.sustainability.explore.service.ExploreService;
import com.sustainability.explore.service.HeatmapCacheService;
import com.sustainability.goal.dto.CreateGoalRequest;
import com.sustainability.goal.entity.BaselineSource;
import com.sustainability.goal.entity.Goal;
import com.sustainability.goal.entity.GoalStatus;
import com.sustainability.goal.repository.GoalRepository;
import com.sustainability.goal.service.GoalService;
import com.sustainability.notification.service.NotificationService;
import com.sustainability.organization.service.CodeGenerator;
import com.sustainability.user.entity.Role;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserPreferenceRepository;
import com.sustainability.user.repository.UserRepository;
import com.sustainability.wrapped.service.WrappedService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class Prompt15ServicesBehaviorTest {

    @Mock private UserBaselineRepository baselineRepository;
    @Mock private EmissionFactorRepository emissionFactorRepository;
    @Mock private UserRepository userRepository;
    @Mock private UserPreferenceRepository userPreferenceRepository;
    @Mock private GoalRepository goalRepository;
    @Mock private AnalyticsRepository analyticsRepository;
    @Mock private NotificationService notificationService;
    @Mock private ActivityLogRepository activityLogRepository;
    @Mock private ChallengeTemplateRepository challengeTemplateRepository;
    @Mock private UserChallengeRepository userChallengeRepository;
    @Mock private CrewRepository crewRepository;
    @Mock private CrewMemberRepository crewMemberRepository;
    @Mock private CrewChallengeRepository crewChallengeRepository;

    private User user;
    private AppProperties props;

    @BeforeEach
    void setup() {
        user = User.builder()
            .id(42L)
            .name("Asha Sharma")
            .email("asha@vayu.test")
            .role(Role.USER)
            .enabled(true)
            .createdAt(Instant.parse("2025-01-01T00:00:00Z"))
            .build();
        props = new AppProperties();
        SecurityContextHolder.getContext().setAuthentication(
            new UsernamePasswordAuthenticationToken("asha@vayu.test", null, Collections.emptyList())
        );
        lenient().when(userRepository.findByEmail("asha@vayu.test")).thenReturn(Optional.of(user));
    }

    @AfterEach
    void cleanup() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void baselineFormulasSkippedUnverifiedFactorsAndQuizGoalFallbackWork() {
        EmissionFactor car = EmissionFactor.builder()
            .category(ActivityCategory.TRANSPORTATION).activityType("CAR_PETROL").displayName("Petrol car")
            .unit("km").factorKgCo2e(new BigDecimal("0.200000")).active(true).verified(true).build();
        EmissionFactor grid = EmissionFactor.builder()
            .category(ActivityCategory.ELECTRICITY).activityType("ELECTRICITY_GRID").displayName("Grid")
            .unit("kWh").factorKgCo2e(new BigDecimal("0.600000")).active(true).verified(true).build();

        when(emissionFactorRepository.findFirstByActivityTypeAndActiveTrueAndVerifiedTrue("CAR_PETROL")).thenReturn(Optional.of(car));
        when(emissionFactorRepository.findFirstByActivityTypeAndActiveTrueAndVerifiedTrue("ELECTRICITY_GRID")).thenReturn(Optional.of(grid));
        when(emissionFactorRepository.findFirstByActivityTypeAndActiveTrueAndVerifiedTrue("MEAL_VEGAN")).thenReturn(Optional.empty());
        when(baselineRepository.findByUserId(42L)).thenReturn(Optional.empty());
        when(baselineRepository.save(any())).thenAnswer(i -> i.getArgument(0));

        BaselineService svc = new BaselineService(baselineRepository, emissionFactorRepository, userRepository, userPreferenceRepository);
        var resp = svc.saveBaseline(new BaselineRequest(
            "CAR_PETROL", new BigDecimal("7"), 7,
            2, "MEAL_VEGAN",
            new BigDecimal("150"),
            null, null, null
        ));

        // commute: 7 * 2 * 7 / 7 * 0.2 = 2.8; elec: 150 / 30 * 0.6 = 3.0; food skipped -> total 5.8
        assertThat(resp.dailyKgEstimate()).isEqualByComparingTo("5.8000");
        assertThat(resp.notIncluded()).containsExactly("FOOD");
        assertThat(resp.assumptions()).hasSize(5);

        // Goal creation with <7 logged days picks up QUIZ source
        ObjectProvider<UserBaselineRepository> prov = new StaticProvider<>(baselineRepository);
        GoalService goalSvc = new GoalService(goalRepository, userRepository, analyticsRepository, notificationService, prov);
        when(goalRepository.findByUserIdAndStatus(42L, GoalStatus.ACTIVE)).thenReturn(Optional.empty());
        when(analyticsRepository.findDistinctLogDates(any(), any(), any())).thenReturn(List.of(LocalDate.now()));
        when(baselineRepository.findByUserId(42L)).thenReturn(Optional.of(
            UserBaseline.builder().user(user).dailyKgEstimate(new BigDecimal("5.8000")).build()
        ));
        when(goalRepository.save(any())).thenAnswer(i -> i.getArgument(0));

        LocalDate today = LocalDate.now();
        var goal = goalSvc.createGoal(new CreateGoalRequest("Quiz goal", new BigDecimal("10"), today, today.plusDays(13)));
        assertThat(goal.baselineSource()).isEqualTo(BaselineSource.QUIZ);
        assertThat(goal.baselineDailyKg()).isEqualByComparingTo("5.8000");
    }

    @Test
    void exploreDayReplayOrderingBudgetTodayAndWrappedPeriodBounds() {
        ObjectProvider<UserBaselineRepository> prov = new StaticProvider<>(baselineRepository);
        GoalService goalSvc = new GoalService(goalRepository, userRepository, analyticsRepository, notificationService, prov);
        ExploreService exploreSvc = new ExploreService(userRepository, activityLogRepository, goalSvc, new HeatmapCacheService(activityLogRepository), props);

        LocalDate today = LocalDate.now();
        Goal active = Goal.builder()
            .id(1L).user(user).targetDailyKg(new BigDecimal("10.0000"))
            .startDate(today.minusDays(1)).endDate(today.plusDays(5)).status(GoalStatus.ACTIVE).build();
        when(goalRepository.findByUserIdAndStatus(42L, GoalStatus.ACTIVE)).thenReturn(Optional.of(active));
        when(activityLogRepository.sumEmissionsByUserIdAndDate(42L, today)).thenReturn(new BigDecimal("12.5000"));

        var budget = exploreSvc.getBudgetToday(today);
        assertThat(budget.available()).isTrue();
        assertThat(budget.overKg()).isEqualByComparingTo("2.5000");
        assertThat(budget.remainingKg()).isEqualByComparingTo("0.0000");

        when(activityLogRepository.findByUserIdAndLogDateBetweenOrderByLogDateAscIdAsc(42L, today, today)).thenReturn(List.of(
            ActivityLog.builder().id(1L).user(user).category(ActivityCategory.FOOD).activityType("RICE").emissionKgCo2e(BigDecimal.TEN).logDate(today).timeOfDay(null).build(),
            ActivityLog.builder().id(2L).user(user).category(ActivityCategory.TRANSPORTATION).activityType("METRO").emissionKgCo2e(BigDecimal.ONE).logDate(today).timeOfDay(LocalTime.of(8, 30)).build()
        ));
        var replay = exploreSvc.getDayReplay(today);
        assertThat(replay.entries().get(0).timeOfDay()).isEqualTo("08:30");
        assertThat(replay.entries().get(1).timeOfDay()).isNull();

        WrappedService ws = new WrappedService(userRepository, null, props);
        assertThatThrownBy(() -> ws.getWrapped("MONTH", "2099-01"))
            .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void crewPrivacyMembershipJoinRateLimitAndOwnerTransfer() {
        RateLimiter limiter = new RateLimiter(new StaticProvider<>(null));
        CrewService crewSvc = new CrewService(
            crewRepository, crewMemberRepository, crewChallengeRepository,
            challengeTemplateRepository, activityLogRepository, userRepository,
            new CodeGenerator(), limiter, props
        );

        // Non-member gets 404
        when(crewMemberRepository.findByCrewIdAndUserId(99L, 42L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> crewSvc.getCrewDetail(99L))
            .isInstanceOf(ResourceNotFoundException.class);

        // 5 bad attempts -> 404 "Invite code not found.", 6th -> 429 "Invite code not found."
        when(crewRepository.findByInviteCode(any())).thenReturn(Optional.empty());
        for (int i = 0; i < 5; i++) {
            assertThatThrownBy(() -> crewSvc.joinCrew(new JoinCrewRequest("ABCDEFGH", "nick")))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessage("Invite code not found.");
        }
        assertThatThrownBy(() -> crewSvc.joinCrew(new JoinCrewRequest("ABCDEFGH", "nick")))
            .isInstanceOf(TooManyRequestsException.class)
            .hasMessage("Invite code not found.");

        // Owner leaving transfers ownership to second longest-standing member
        User nextUser = User.builder().id(77L).name("Ravi").email("ravi@vayu.test").build();
        Crew crew = Crew.builder().id(5L).name("Green Crew").inviteCode("ABC12345").owner(user).build();
        CrewMember ownerMem = CrewMember.builder().id(10L).crew(crew).user(user).nickname("asha").build();
        CrewMember nextMem = CrewMember.builder().id(11L).crew(crew).user(nextUser).nickname("ravi").build();
        when(crewMemberRepository.findByCrewIdAndUserId(5L, 42L)).thenReturn(Optional.of(ownerMem));
        when(crewMemberRepository.findByCrewIdOrderByJoinedAtAscIdAsc(5L)).thenReturn(List.of(ownerMem, nextMem));

        crewSvc.leaveCrew(5L);
        assertThat(crew.getOwner().getId()).isEqualTo(77L);
        verify(crewRepository).save(crew);
    }

    @Test
    void challengeMaxActiveLimitAndLeaveGuardWork() {
        ChallengeService svc = new ChallengeService(
            challengeTemplateRepository, userChallengeRepository, userRepository,
            activityLogRepository, notificationService,
            new StaticProvider<>(null), props, null
        );
        ChallengeTemplate tpl = ChallengeTemplate.builder().id(9L).code("LOG_5").ruleType("LOG_DAYS").target(5).active(true).build();
        when(challengeTemplateRepository.findById(9L)).thenReturn(Optional.of(tpl));
        when(userChallengeRepository.findByUserIdAndStatusAndWeekStartBefore(any(), any(), any())).thenReturn(List.of());
        when(userChallengeRepository.findByUserIdAndTemplateIdAndWeekStart(any(), any(), any())).thenReturn(Optional.empty());
        when(userChallengeRepository.countByUserIdAndWeekStartAndStatus(any(), any(), any())).thenReturn(3L);

        assertThatThrownBy(() -> svc.joinWeeklyChallenge(9L, LocalDate.now()))
            .isInstanceOf(ConflictException.class);

        UserChallenge oldWithProgress = UserChallenge.builder()
            .id(15L).user(user).template(tpl).status("ACTIVE").progress(2)
            .joinedAt(Instant.now().minusSeconds(90000)).build();
        when(userChallengeRepository.findByIdAndUserId(15L, 42L)).thenReturn(Optional.of(oldWithProgress));
        assertThatThrownBy(() -> svc.leaveChallenge(15L)).isInstanceOf(ConflictException.class);
    }

    private record StaticProvider<T>(T value) implements ObjectProvider<T> {
        @Override public T getObject(Object... args) { return value; }
        @Override public T getIfAvailable() { return value; }
        @Override public T getIfUnique() { return value; }
        @Override public T getObject() { return value; }
    }
}
