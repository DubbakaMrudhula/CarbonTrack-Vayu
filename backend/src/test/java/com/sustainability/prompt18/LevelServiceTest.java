package com.sustainability.prompt18;

import com.sustainability.activity.repository.ActivityLogRepository;
import com.sustainability.badge.entity.UserBadge;
import com.sustainability.badge.repository.UserBadgeRepository;
import com.sustainability.level.dto.LevelDtos.LevelOverviewResponse;
import com.sustainability.level.entity.UserLevelProgress;
import com.sustainability.level.repository.UserLevelProgressRepository;
import com.sustainability.level.service.LevelService;
import com.sustainability.offset.repository.OffsetPledgeRepository;
import com.sustainability.user.entity.Role;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class LevelServiceTest {

    private UserLevelProgressRepository progressRepository;
    private UserRepository userRepository;
    private ActivityLogRepository activityLogRepository;
    private UserBadgeRepository badgeRepository;
    private OffsetPledgeRepository pledgeRepository;
    private LevelService levelService;
    private User alice;

    @BeforeEach
    void setUp() {
        progressRepository = mock(UserLevelProgressRepository.class);
        userRepository = mock(UserRepository.class);
        activityLogRepository = mock(ActivityLogRepository.class);
        badgeRepository = mock(UserBadgeRepository.class);
        pledgeRepository = mock(OffsetPledgeRepository.class);

        alice = User.builder().id(1L).name("Alice").email("alice@vayu.test").role(Role.USER).build();
        when(userRepository.findByEmail("alice@vayu.test")).thenReturn(Optional.of(alice));

        levelService = new LevelService(
            progressRepository,
            userRepository,
            activityLogRepository,
            badgeRepository,
            pledgeRepository
        );
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void computesXpLevelQuestsAndEquipsUnlockedTheme() {
        when(activityLogRepository.countByUserId(1L)).thenReturn(6L); // 90 XP
        when(badgeRepository.findByUserId(1L)).thenReturn(List.of(UserBadge.builder().id(1L).build())); // +50 XP
        when(pledgeRepository.findByUserIdOrderByClaimedAtDesc(1L)).thenReturn(List.of()); // 140 XP -> Level 2

        UserLevelProgress saved = UserLevelProgress.builder().id(1L).user(alice).selectedTheme("emerald-classic").build();
        when(progressRepository.findByUserId(1L)).thenReturn(Optional.of(saved));
        when(progressRepository.save(any(UserLevelProgress.class))).thenAnswer(inv -> inv.getArgument(0));

        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken("alice@vayu.test", "N/A"));

        LevelOverviewResponse overview = levelService.getOverview();
        assertEquals(2, overview.level());
        assertEquals(140, overview.totalXp());
        assertTrue(overview.seasonalQuests().get(0).completed());

        LevelOverviewResponse updated = levelService.selectTheme("sunrise-meadow");
        assertEquals("sunrise-meadow", updated.selectedTheme());
    }
}
