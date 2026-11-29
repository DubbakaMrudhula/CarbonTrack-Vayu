package com.sustainability.community;

import com.sustainability.analytics.listener.AnalyticsCacheEvictionListener;
import com.sustainability.analytics.repository.AnalyticsRepository;
import com.sustainability.badge.repository.UserBadgeRepository;
import com.sustainability.challenge.entity.ChallengeTemplate;
import com.sustainability.challenge.entity.UserChallenge;
import com.sustainability.challenge.repository.ChallengeTemplateRepository;
import com.sustainability.challenge.repository.UserChallengeRepository;
import com.sustainability.common.RateLimiter;
import com.sustainability.community.dto.CommunityChallengeResponse;
import com.sustainability.community.dto.CommunityStatsResponse;
import com.sustainability.community.dto.HabitDto;
import com.sustainability.community.dto.HabitTipDto;
import com.sustainability.community.dto.UpdateCommunityProfileRequest;
import com.sustainability.community.entity.CommunityProfile;
import com.sustainability.community.repository.CommunityProfileRepository;
import com.sustainability.community.service.CommunityChallengeService;
import com.sustainability.community.service.CommunityHabitService;
import com.sustainability.community.service.CommunityService;
import com.sustainability.community.service.CommunityStatsService;
import com.sustainability.community.service.HabitCalculator;
import com.sustainability.community.service.ReservedUsernameService;
import com.sustainability.config.AppProperties;
import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.emission.entity.EmissionFactor;
import com.sustainability.emission.repository.EmissionFactorRepository;
import com.sustainability.exception.ConflictException;
import com.sustainability.exception.FieldValidationException;
import com.sustainability.exception.ResourceNotFoundException;
import com.sustainability.leaderboard.dto.LeaderboardMeResponse;
import com.sustainability.leaderboard.dto.LeaderboardWindow;
import com.sustainability.leaderboard.service.LeaderboardCalculator;
import com.sustainability.leaderboard.service.LeaderboardService;
import com.sustainability.recommendation.entity.RecommendationTip;
import com.sustainability.recommendation.repository.RecommendationTipRepository;
import com.sustainability.user.entity.Role;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.beans.factory.support.StaticListableBeanFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CommunityAndLeaderboardUnitTest {

    @Mock private CommunityProfileRepository profileRepository;
    @Mock private UserRepository userRepository;
    @Mock private UserBadgeRepository userBadgeRepository;
    @Mock private LeaderboardService mockLeaderboardService;
    @Mock private CommunityHabitService mockHabitService;
    @Mock private AnalyticsCacheEvictionListener cacheEvictionListener;
    @Mock private AnalyticsRepository analyticsRepository;
    @Mock private EmissionFactorRepository emissionFactorRepository;
    @Mock private RecommendationTipRepository tipRepository;
    @Mock private ChallengeTemplateRepository templateRepository;
    @Mock private UserChallengeRepository userChallengeRepository;

    private AppProperties appProperties;
    private ReservedUsernameService reservedUsernameService;
    private RateLimiter rateLimiter;
    private CommunityService communityService;
    private User user;

    @BeforeEach
    void setUp() {
        appProperties = new AppProperties();
        reservedUsernameService = new ReservedUsernameService(
            List.of("admin", "vayu", "moderator", "support")
        );
        rateLimiter = new RateLimiter(new StaticListableBeanFactory().getBeanProvider(StringRedisTemplate.class));
        communityService = new CommunityService(
            profileRepository,
            userRepository,
            userBadgeRepository,
            reservedUsernameService,
            rateLimiter,
            mockLeaderboardService,
            mockHabitService,
            cacheEvictionListener,
            appProperties
        );

        user = User.builder()
            .id(10L)
            .name("Priya Nair")
            .email("priya@vayu.test")
            .role(Role.USER)
            .enabled(true)
            .createdAt(Instant.parse("2026-06-15T10:00:00Z"))
            .build();

        SecurityContextHolder.getContext().setAuthentication(
            new UsernamePasswordAuthenticationToken("priya@vayu.test", null, List.of())
        );
        lenient().when(userRepository.findByEmail("priya@vayu.test")).thenReturn(Optional.of(user));
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void reservedAndInvalidUsernamesAreRejectedAfterNormalization() {
        assertTrue(reservedUsernameService.containsReservedWord("My_Admin-01"));
        assertTrue(reservedUsernameService.containsReservedWord("VA_YU_team"));
        assertFalse(reservedUsernameService.containsReservedWord("green_commuter"));

        CommunityProfile lazyProfile = CommunityProfile.builder().id(1L).user(user).build();
        when(profileRepository.findByUserId(10L)).thenReturn(Optional.of(lazyProfile));

        assertThrows(FieldValidationException.class, () ->
            communityService.updateMe(new UpdateCommunityProfileRequest("ab", false, true, false, false))
        );
        assertThrows(FieldValidationException.class, () ->
            communityService.updateMe(new UpdateCommunityProfileRequest("1walker", false, true, false, false))
        );
        assertThrows(FieldValidationException.class, () ->
            communityService.updateMe(new UpdateCommunityProfileRequest("user@name", false, true, false, false))
        );
        assertThrows(FieldValidationException.class, () ->
            communityService.updateMe(new UpdateCommunityProfileRequest("sys_vayu-9", false, true, false, false))
        );
    }

    @Test
    void usernameUniquenessRaceAndCooldownAreEnforced() {
        CommunityProfile existing = CommunityProfile.builder()
            .id(1L)
            .user(user)
            .username("old_walker")
            .usernameChangedAt(Instant.now().minus(5, ChronoUnit.DAYS))
            .build();
        when(profileRepository.findByUserId(10L)).thenReturn(Optional.of(existing));

        assertThrows(ConflictException.class, () ->
            communityService.updateMe(new UpdateCommunityProfileRequest("new_walker", false, true, false, false))
        );

        existing.setUsernameChangedAt(null);
        when(profileRepository.existsByUsernameIgnoreCaseAndUserIdNot("taken_name", 10L)).thenReturn(true);
        ConflictException takenEx = assertThrows(ConflictException.class, () ->
            communityService.updateMe(new UpdateCommunityProfileRequest("taken_name", false, true, false, false))
        );
        assertEquals("That username is taken.", takenEx.getMessage());

        when(profileRepository.existsByUsernameIgnoreCaseAndUserIdNot("race_name", 10L)).thenReturn(false);
        when(profileRepository.saveAndFlush(any())).thenThrow(new DataIntegrityViolationException("uq_community_profiles_username_lower"));
        ConflictException raceEx = assertThrows(ConflictException.class, () ->
            communityService.updateMe(new UpdateCommunityProfileRequest("race_name", false, true, false, false))
        );
        assertEquals("That username is taken.", raceEx.getMessage());
    }

    @Test
    void optInRequiresUsernameConsentAndHabitsRequiresOptInAndEvictsCache() {
        CommunityProfile profile = CommunityProfile.builder().id(1L).user(user).username("eco_priya").leaderboardOptIn(false).build();
        when(profileRepository.findByUserId(10L)).thenReturn(Optional.of(profile));
        when(profileRepository.saveAndFlush(any())).thenAnswer(inv -> inv.getArgument(0));

        assertThrows(FieldValidationException.class, () ->
            communityService.updateMe(new UpdateCommunityProfileRequest("eco_priya", true, true, false, false))
        );
        assertThrows(FieldValidationException.class, () ->
            communityService.updateMe(new UpdateCommunityProfileRequest("eco_priya", false, true, true, false))
        );

        var optedIn = communityService.updateMe(new UpdateCommunityProfileRequest("eco_priya", true, true, true, true));
        assertTrue(optedIn.leaderboardOptIn());
        assertTrue(optedIn.showHabits());
        assertNotNull(optedIn.optedInAt());

        var optedOut = communityService.updateMe(new UpdateCommunityProfileRequest(null, false, true, null, false));
        assertFalse(optedOut.leaderboardOptIn());
        assertFalse(optedOut.showHabits());
        verify(cacheEvictionListener, org.mockito.Mockito.times(2)).evictCommunityAndLeaderboardCaches();
    }

    @Test
    void defaultProfileOptInAndCacheEvictionResilienceWhenRedisDown() {
        when(profileRepository.findByUserId(10L)).thenReturn(Optional.empty());
        when(profileRepository.existsByUsernameIgnoreCase("member_10")).thenReturn(false);
        when(profileRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        CommunityProfile created = communityService.getOrCreateProfile(user);
        assertEquals("member_10", created.getUsername());
        assertTrue(created.isLeaderboardOptIn());
        assertNotNull(created.getOptedInAt());
        assertNull(created.getUsernameChangedAt());

        // Cache eviction must swallow Redis connectivity exceptions instead of throwing 500
        org.springframework.cache.CacheManager failingManager = org.mockito.Mockito.mock(org.springframework.cache.CacheManager.class);
        org.springframework.cache.Cache failingCache = org.mockito.Mockito.mock(org.springframework.cache.Cache.class);
        when(failingManager.getCache(any())).thenReturn(failingCache);
        org.mockito.Mockito.doThrow(new org.springframework.data.redis.RedisConnectionFailureException("Connection refused"))
            .when(failingCache).clear();

        AnalyticsCacheEvictionListener listener = new AnalyticsCacheEvictionListener(failingManager);
        listener.evictCommunityAndLeaderboardCaches();
    }

    @Test
    void getPublicProfileReturnsIdentical404ForUnknownHiddenNotOptedInOrIneligible() {
        when(profileRepository.findByUsernameIgnoreCase("missing")).thenReturn(Optional.empty());
        assertEquals("Profile not found.", assertThrows(ResourceNotFoundException.class,
            () -> communityService.getPublicProfile("missing", LocalDate.of(2026, 11, 20))).getMessage());

        CommunityProfile notOpted = CommunityProfile.builder().user(user).username("hiddenuser").leaderboardOptIn(false).hiddenByAdmin(false).build();
        when(profileRepository.findByUsernameIgnoreCase("hiddenuser")).thenReturn(Optional.of(notOpted));
        assertEquals("Profile not found.", assertThrows(ResourceNotFoundException.class,
            () -> communityService.getPublicProfile("hiddenuser", LocalDate.of(2026, 11, 20))).getMessage());

        CommunityProfile adminHidden = CommunityProfile.builder().user(user).username("blockeduser").leaderboardOptIn(true).hiddenByAdmin(true).build();
        when(profileRepository.findByUsernameIgnoreCase("blockeduser")).thenReturn(Optional.of(adminHidden));
        assertEquals("Profile not found.", assertThrows(ResourceNotFoundException.class,
            () -> communityService.getPublicProfile("blockeduser", LocalDate.of(2026, 11, 20))).getMessage());

        CommunityProfile eligibleProfile = CommunityProfile.builder().user(user).username("validuser").leaderboardOptIn(true).hiddenByAdmin(false).build();
        when(profileRepository.findByUsernameIgnoreCase("validuser")).thenReturn(Optional.of(eligibleProfile));
        when(mockLeaderboardService.resolveDate(any())).thenReturn(LocalDate.of(2026, 11, 20));
        when(mockLeaderboardService.computeCalculation(any(), any())).thenReturn(
            new LeaderboardCalculator.CalculationResult(false, "NEEDS_MORE_PARTICIPANTS", 15, 0, List.of(), List.of())
        );
        assertEquals("Profile not found.", assertThrows(ResourceNotFoundException.class,
            () -> communityService.getPublicProfile("validuser", LocalDate.of(2026, 11, 20))).getMessage());
    }

    @Test
    void leaderboardCalculatorEnforcesRankingTiesCoverageCategoriesStrengthsAndMinParticipants() {
        LeaderboardCalculator calc = new LeaderboardCalculator();
        List<LeaderboardCalculator.ParticipantInput> inputs = new ArrayList<>();

        // Exact 50% boundary (4 days for 7-day window): 10 eligible + 2 ineligible
        for (int i = 0; i < 10; i++) {
            Map<ActivityCategory, BigDecimal> catKg = new EnumMap<>(ActivityCategory.class);
            Map<ActivityCategory, Long> catCnt = new EnumMap<>(ActivityCategory.class);
            BigDecimal transKg = (i == 0) ? new BigDecimal("2.00") : new BigDecimal("20.00");
            BigDecimal elecKg = (i == 1 || i == 2) ? new BigDecimal("6.00") : new BigDecimal("14.00");
            if (i == 0) elecKg = new BigDecimal("10.00");
            catKg.put(ActivityCategory.TRANSPORTATION, transKg);
            catKg.put(ActivityCategory.ELECTRICITY, elecKg);
            catCnt.put(ActivityCategory.TRANSPORTATION, 4L);
            catCnt.put(ActivityCategory.ELECTRICITY, 4L);

            inputs.add(new LeaderboardCalculator.ParticipantInput(
                (long) (i + 1),
                i == 1 ? "Zebra" : (i == 2 ? "alpha" : "user_" + i),
                true, false, 4, transKg.add(elecKg), 2, catKg, catCnt
            ));
        }

        // Only 3 days logged -> below 4-day minimum (excluded)
        inputs.add(new LeaderboardCalculator.ParticipantInput(99L, "low_days", true, false, 3, new BigDecimal("5.00"), 2, Map.of(), Map.of()));
        // Only 1 category -> excluded
        inputs.add(new LeaderboardCalculator.ParticipantInput(100L, "one_cat", true, false, 5, new BigDecimal("5.00"), 1, Map.of(), Map.of()));
        // Zero total -> excluded
        inputs.add(new LeaderboardCalculator.ParticipantInput(101L, "zero_user", true, false, 5, BigDecimal.ZERO, 2, Map.of(), Map.of()));

        var res = calc.calculate(inputs, 7, 0.5, 2, 10, 50, 0.8);
        assertTrue(res.available());
        assertEquals(4, res.daysNeeded());
        assertEquals(10, res.eligibleCount());

        // Rank 1: user_0 (avg = 12/4 = 3.0000), low transportation ratio <= 0.8 -> strength TRANSPORTATION
        assertEquals(1, res.topEntries().get(0).rank());
        assertEquals("user_0", res.topEntries().get(0).username());
        assertEquals(List.of(ActivityCategory.TRANSPORTATION), res.topEntries().get(0).strengths());

        // Rank 2 tie: alpha before Zebra by lowercase username, both rank 2, next rank is 4 (1,2,2,4)
        assertEquals(2, res.topEntries().get(1).rank());
        assertEquals("alpha", res.topEntries().get(1).username());
        assertEquals(2, res.topEntries().get(2).rank());
        assertEquals("Zebra", res.topEntries().get(2).username());
        assertEquals(4, res.topEntries().get(3).rank());

        // Below minParticipants returns available=false and zero top entries
        var hiddenRes = calc.calculate(inputs.subList(0, 5), 7, 0.5, 2, 10, 50, 0.8);
        assertFalse(hiddenRes.available());
        assertEquals("NEEDS_MORE_PARTICIPANTS", hiddenRes.reason());
        assertTrue(hiddenRes.topEntries().isEmpty());
    }

    @Test
    void leaderboardMeStandingReasonsWorkAccurately() {
        LeaderboardService realLbService = new LeaderboardService(
            profileRepository, analyticsRepository, userBadgeRepository, userRepository, mockHabitService, appProperties
        );

        when(profileRepository.findByUserId(10L)).thenReturn(Optional.empty());
        LeaderboardMeResponse notOpted = realLbService.getMyStanding(LeaderboardWindow.LAST_7_DAYS, LocalDate.of(2026, 11, 20));
        assertEquals("NOT_OPTED_IN", notOpted.reason());

        CommunityProfile adminHidden = CommunityProfile.builder().user(user).username("priya").leaderboardOptIn(true).hiddenByAdmin(true).build();
        when(profileRepository.findByUserId(10L)).thenReturn(Optional.of(adminHidden));
        assertEquals("HIDDEN_BY_ADMIN", realLbService.getMyStanding(LeaderboardWindow.LAST_7_DAYS, LocalDate.of(2026, 11, 20)).reason());

        CommunityProfile active = CommunityProfile.builder().user(user).username("priya").leaderboardOptIn(true).hiddenByAdmin(false).build();
        when(profileRepository.findByUserId(10L)).thenReturn(Optional.of(active));
        when(analyticsRepository.findDistinctLoggedDaysByUsers(any(), any(), any())).thenReturn(List.<Object[]>of(new Object[]{10L, 2L}));
        LeaderboardMeResponse fewDays = realLbService.getMyStanding(LeaderboardWindow.LAST_7_DAYS, LocalDate.of(2026, 11, 20));
        assertEquals("NOT_ENOUGH_DAYS", fewDays.reason());
        assertEquals(2, fewDays.daysLogged());
        assertEquals(4, fewDays.daysNeeded());
    }

    @Test
    void habitCalculatorRespectsBucketsMinimumAndMax3AndTipMatching() {
        HabitCalculator habitCalc = new HabitCalculator();
        Map<ActivityCategory, Map<String, Long>> data = new EnumMap<>(ActivityCategory.class);
        data.put(ActivityCategory.TRANSPORTATION, Map.of("Rail and metro", 8L, "Car (own)", 2L)); // 80% MOST
        data.put(ActivityCategory.ELECTRICITY, Map.of("Grid electricity", 3L, "Renewable electricity", 3L)); // 50% MANY
        data.put(ActivityCategory.FOOD, Map.of("Plant proteins", 2L, "Rice dishes", 2L, "More meal types", 2L)); // 33% skip (<40)
        data.put(ActivityCategory.SHOPPING, Map.of("Secondhand", 4L)); // total 4 < 5 skip

        List<HabitDto> habits = habitCalc.calculateHabits(data);
        assertEquals(2, habits.size());
        assertEquals("MOST", habits.get(0).shareBucket());
        assertEquals("Rail and metro", habits.get(0).modeGroup());
        assertEquals("MANY", habits.get(1).shareBucket());

        CommunityHabitService habitSvc = new CommunityHabitService(analyticsRepository, emissionFactorRepository, tipRepository);
        EmissionFactor altFactor = EmissionFactor.builder().activityType("RAIL_LONG_DISTANCE").modeGroup("Rail and metro").active(true).verified(true).build();
        EmissionFactor srcVerified = EmissionFactor.builder().activityType("FLIGHT_SHORT_HAUL").modeGroup("Flight").active(true).verified(true).build();
        RecommendationTip verifiedTip = RecommendationTip.builder().id(1L).activityType("FLIGHT_SHORT_HAUL").alternativeActivityType("RAIL_LONG_DISTANCE").title("Take rail").body("Rail is lower").comparisonNote("Same distance").build();
        RecommendationTip unverifiedTip = RecommendationTip.builder().id(2L).activityType("UNVERIFIED_MODE").alternativeActivityType("RAIL_LONG_DISTANCE").title("Skip me").body("Hidden").build();

        when(emissionFactorRepository.findByModeGroupAndActiveTrueAndVerifiedTrue("Rail and metro")).thenReturn(List.of(altFactor));
        when(emissionFactorRepository.findByModeGroupAndActiveTrueAndVerifiedTrue("Grid electricity")).thenReturn(List.of());
        when(tipRepository.findByActiveTrueAndAlternativeActivityTypeInOrderBySortOrderAscIdAsc(anyCollection())).thenReturn(List.of(verifiedTip, unverifiedTip));
        when(emissionFactorRepository.findFirstByActivityTypeAndActiveTrueAndVerifiedTrue("FLIGHT_SHORT_HAUL")).thenReturn(Optional.of(srcVerified));
        when(emissionFactorRepository.findFirstByActivityTypeAndActiveTrueAndVerifiedTrue("UNVERIFIED_MODE")).thenReturn(Optional.empty());

        List<HabitTipDto> tips = habitSvc.findTipsForHabits(habits);
        assertEquals(1, tips.size());
        assertEquals("Take rail", tips.get(0).title());
    }

    @Test
    void communityStatsAndChallengeHideCountsBelowMinCohortAndRotateDeterministically() {
        CommunityStatsService statsService = new CommunityStatsService(analyticsRepository, appProperties);
        when(analyticsRepository.findCohortCategoryAggregates(any(), any())).thenReturn(List.<Object[]>of(
            new Object[]{1L, ActivityCategory.TRANSPORTATION, new BigDecimal("10"), 4L}
        ));
        CommunityStatsResponse stats = statsService.getCommunityStats(30, LocalDate.of(2026, 11, 20));
        assertFalse(stats.available());
        assertEquals("NEEDS_MORE_PARTICIPANTS", stats.reason());
        assertNull(stats.activeUserCount());
        assertNull(stats.overallDailyAvgKg());

        ChallengeTemplate t1 = ChallengeTemplate.builder().id(1L).code("WEEKLY_A").title("A").description("Desc A").targetDays(5).sortOrder(1).active(true).build();
        ChallengeTemplate t2 = ChallengeTemplate.builder().id(2L).code("WEEKLY_B").title("B").description("Desc B").targetDays(5).sortOrder(2).active(true).build();
        CommunityChallengeService challengeSvc = new CommunityChallengeService(templateRepository, userChallengeRepository, analyticsRepository, userRepository, appProperties);

        when(templateRepository.findByActiveTrueOrderBySortOrderAscIdAsc()).thenReturn(List.of(t1, t2));
        when(userChallengeRepository.findByUserIdAndTemplateIdAndWeekStart(any(), any(), any())).thenReturn(Optional.empty());
        when(userChallengeRepository.findByTemplateIdAndWeekStart(any(), any())).thenReturn(
            List.of(UserChallenge.builder().user(user).template(t1).build())
        );

        LocalDate wednesday = LocalDate.of(2026, 11, 18); // ISO week 47 -> (47-1)%2 = 0 -> t1
        CommunityChallengeResponse r1 = challengeSvc.getWeeklyChallenge(wednesday);
        CommunityChallengeResponse r2 = challengeSvc.getWeeklyChallenge(LocalDate.of(2026, 11, 20)); // same ISO week -> same template & Monday weekStart
        assertEquals(r1.code(), r2.code());
        assertEquals(LocalDate.of(2026, 11, 16), r1.weekStart());
        assertNull(r1.participantCount());
        assertNull(r1.completedCount());
    }
}
