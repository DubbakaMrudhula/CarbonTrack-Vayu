package com.sustainability.prompt18;

import com.sustainability.activity.repository.ActivityLogRepository;
import com.sustainability.badge.entity.UserBadge;
import com.sustainability.badge.repository.UserBadgeRepository;
import com.sustainability.duel.dto.DuelDtos.CreateDuelRequest;
import com.sustainability.duel.dto.DuelDtos.DuelSummaryDto;
import com.sustainability.duel.dto.DuelDtos.StreakShieldDto;
import com.sustainability.duel.entity.CarbonDuel;
import com.sustainability.duel.entity.UserStreakShield;
import com.sustainability.duel.repository.CarbonDuelRepository;
import com.sustainability.duel.repository.UserStreakShieldRepository;
import com.sustainability.duel.service.DuelService;
import com.sustainability.offset.dto.OffsetDtos.ClaimOffsetMilestoneRequest;
import com.sustainability.offset.dto.OffsetDtos.OffsetPledgeDto;
import com.sustainability.offset.dto.OffsetDtos.OffsetSummaryResponse;
import com.sustainability.offset.entity.OffsetPledge;
import com.sustainability.offset.repository.OffsetPledgeRepository;
import com.sustainability.offset.service.OffsetService;
import com.sustainability.user.entity.Role;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class DuelAndOffsetServiceTest {

    private UserRepository userRepository;
    private CarbonDuelRepository duelRepository;
    private UserStreakShieldRepository shieldRepository;
    private ActivityLogRepository activityLogRepository;
    private OffsetPledgeRepository pledgeRepository;
    private UserBadgeRepository badgeRepository;

    private DuelService duelService;
    private OffsetService offsetService;

    private User alice;
    private User bob;

    @SuppressWarnings("unchecked")
    @BeforeEach
    void setUp() {
        userRepository = mock(UserRepository.class);
        duelRepository = mock(CarbonDuelRepository.class);
        shieldRepository = mock(UserStreakShieldRepository.class);
        activityLogRepository = mock(ActivityLogRepository.class);
        pledgeRepository = mock(OffsetPledgeRepository.class);
        badgeRepository = mock(UserBadgeRepository.class);

        alice = User.builder().id(1L).name("Alice").email("alice@vayu.test").role(Role.USER).build();
        bob = User.builder().id(2L).name("Bob").email("bob@vayu.test").role(Role.USER).build();

        when(userRepository.findByEmail("alice@vayu.test")).thenReturn(Optional.of(alice));
        when(userRepository.findByEmail("bob@vayu.test")).thenReturn(Optional.of(bob));

        duelService = new DuelService(duelRepository, shieldRepository, userRepository, activityLogRepository);

        ObjectProvider<DuelService> duelProvider = mock(ObjectProvider.class);
        when(duelProvider.getIfAvailable()).thenReturn(duelService);
        offsetService = new OffsetService(pledgeRepository, userRepository, badgeRepository, activityLogRepository, duelProvider);
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void createsAndAccepts7DayDuelAndTracksEmissions() {
        when(duelRepository.save(any(CarbonDuel.class))).thenAnswer(inv -> {
            CarbonDuel d = inv.getArgument(0);
            if (d.getId() == null) d.setId(10L);
            return d;
        });
        when(activityLogRepository.sumEmissionsByUserIdBetween(any(), any(LocalDate.class), any(LocalDate.class)))
            .thenReturn(BigDecimal.valueOf(12.5));

        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken("alice@vayu.test", "N/A"));
        DuelSummaryDto created = duelService.createDuel(new CreateDuelRequest("bob@vayu.test", "Bike Week Duel"));
        assertEquals("PENDING", created.status());
        assertEquals("Alice", created.challengerName());
        assertEquals("Bob", created.opponentName());

        CarbonDuel stored = CarbonDuel.builder()
            .id(10L)
            .challenger(alice)
            .opponent(bob)
            .title("Bike Week Duel")
            .status("PENDING")
            .startDate(LocalDate.now())
            .endDate(LocalDate.now().plusDays(6))
            .build();
        when(duelRepository.findById(10L)).thenReturn(Optional.of(stored));

        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken("bob@vayu.test", "N/A"));
        DuelSummaryDto accepted = duelService.respondToDuel(10L, true);
        assertEquals("ACTIVE", accepted.status());
        assertEquals(7, accepted.daysRemaining());
    }

    @Test
    void claimsVerifiedOffsetMilestoneAwardsCertificateAndStreakShield() {
        when(badgeRepository.findByUserId(1L)).thenReturn(List.of(UserBadge.builder().id(100L).build()));
        when(activityLogRepository.countByUserId(1L)).thenReturn(2L);
        when(pledgeRepository.existsByUserIdAndMilestoneCode(1L, "FIRST_TREE")).thenReturn(false);
        when(pledgeRepository.findByUserIdOrderByClaimedAtDesc(1L)).thenReturn(List.of());
        when(pledgeRepository.save(any(OffsetPledge.class))).thenAnswer(inv -> {
            OffsetPledge p = inv.getArgument(0);
            p.setId(55L);
            return p;
        });

        UserStreakShield shield = UserStreakShield.builder().id(1L).user(alice).shieldsAvailable(0).shieldsUsed(0).build();
        when(shieldRepository.findByUserId(1L)).thenReturn(Optional.of(shield));
        when(shieldRepository.save(any(UserStreakShield.class))).thenAnswer(inv -> inv.getArgument(0));

        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken("alice@vayu.test", "N/A"));
        OffsetSummaryResponse summary = offsetService.getSummary();
        assertEquals(35.0, summary.earnedCreditKg());
        assertTrue(summary.milestones().get(0).unlocked());

        OffsetPledgeDto claimed = offsetService.claimMilestone(new ClaimOffsetMilestoneRequest("FIRST_TREE"));
        assertEquals(1, claimed.treesPlanted());
        assertTrue(claimed.certificateCode().startsWith("VAYU-TREE-"));

        StreakShieldDto used = duelService.useStreakShield();
        assertEquals(0, used.shieldsAvailable());
        assertEquals(1, used.shieldsUsed());
    }
}
