package com.sustainability.level.service;

import com.sustainability.activity.repository.ActivityLogRepository;
import com.sustainability.badge.repository.UserBadgeRepository;
import com.sustainability.exception.ConflictException;
import com.sustainability.exception.ResourceNotFoundException;
import com.sustainability.level.dto.LevelDtos.CosmeticThemeDto;
import com.sustainability.level.dto.LevelDtos.LevelOverviewResponse;
import com.sustainability.level.dto.LevelDtos.SeasonalQuestDto;
import com.sustainability.level.entity.UserLevelProgress;
import com.sustainability.level.repository.UserLevelProgressRepository;
import com.sustainability.offset.repository.OffsetPledgeRepository;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

@Service
public class LevelService {

    private record ThemeSpec(String id, String name, String description, int unlockLevel, String primaryHex) {}

    private static final List<ThemeSpec> THEMES = List.of(
        new ThemeSpec("emerald-classic", "Emerald Classic", "Default lush green garden and trophy stage", 1, "#15803d"),
        new ThemeSpec("sunrise-meadow", "Sunrise Meadow", "Warm golden-hour glow across your 3D Eco-World", 2, "#d97706"),
        new ThemeSpec("ocean-breeze", "Ocean Breeze", "Coastal teal & sky-blue palette for 3D rooms", 3, "#0284c7"),
        new ThemeSpec("starlight-canopy", "Starlight Canopy", "Midnight bioluminescent forest theme", 4, "#4f46e5"),
        new ThemeSpec("golden-solstice", "Golden Solstice", "Prestige solar-gold trim for Trophy Room", 5, "#ca8a04")
    );

    private static final String[] LEVEL_TITLES = {
        "Seedling", "Eco Sprout", "Green Sapling", "Canopy Keeper", "Climate Guardian", "Earth Legend"
    };

    private final UserLevelProgressRepository progressRepository;
    private final UserRepository userRepository;
    private final ActivityLogRepository activityLogRepository;
    private final UserBadgeRepository userBadgeRepository;
    private final OffsetPledgeRepository offsetPledgeRepository;

    public LevelService(
        UserLevelProgressRepository progressRepository,
        UserRepository userRepository,
        ActivityLogRepository activityLogRepository,
        UserBadgeRepository userBadgeRepository,
        OffsetPledgeRepository offsetPledgeRepository
    ) {
        this.progressRepository = progressRepository;
        this.userRepository = userRepository;
        this.activityLogRepository = activityLogRepository;
        this.userBadgeRepository = userBadgeRepository;
        this.offsetPledgeRepository = offsetPledgeRepository;
    }

    private User getAuthenticatedUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || auth.getName() == null) {
            throw new BadCredentialsException("No authenticated user in security context");
        }
        return userRepository.findByEmail(auth.getName().toLowerCase().trim())
            .orElseThrow(() -> new ResourceNotFoundException("Authenticated user not found"));
    }

    @Transactional(readOnly = true)
    public LevelOverviewResponse getOverview() {
        User me = getAuthenticatedUser();
        long activities = activityLogRepository.countByUserId(me.getId());
        int badges = userBadgeRepository.findByUserId(me.getId()).size();
        int pledges = offsetPledgeRepository.findByUserIdOrderByClaimedAtDesc(me.getId()).size();

        int totalXp = (int) (activities * 15 + badges * 50 + pledges * 40);
        int level = Math.min(6, 1 + totalXp / 100);
        int currentLevelXp = totalXp % 100;
        int nextLevelXp = 100;
        String levelTitle = LEVEL_TITLES[Math.min(LEVEL_TITLES.length - 1, level - 1)];

        String selectedTheme = progressRepository.findByUserId(me.getId())
            .map(UserLevelProgress::getSelectedTheme)
            .orElse("emerald-classic");

        List<CosmeticThemeDto> themeDtos = THEMES.stream()
            .map(t -> new CosmeticThemeDto(
                t.id(),
                t.name(),
                t.description(),
                t.unlockLevel(),
                level >= t.unlockLevel(),
                t.id().equals(selectedTheme),
                t.primaryHex()
            ))
            .toList();

        List<SeasonalQuestDto> quests = List.of(
            new SeasonalQuestDto(
                "QUEST_LOG_5",
                "Winter Low-Carbon Kickoff",
                "Log 5 daily sustainability activities",
                (int) Math.min(5, activities),
                5,
                75,
                activities >= 5
            ),
            new SeasonalQuestDto(
                "QUEST_BADGE_2",
                "Badge Collector",
                "Earn 2 sustainability badges",
                Math.min(2, badges),
                2,
                100,
                badges >= 2
            ),
            new SeasonalQuestDto(
                "QUEST_TREE_1",
                "Plant Your First Tree",
                "Claim 1 verified tree-planting milestone",
                Math.min(1, pledges),
                1,
                80,
                pledges >= 1
            )
        );

        return new LevelOverviewResponse(
            level,
            levelTitle,
            totalXp,
            currentLevelXp,
            nextLevelXp,
            selectedTheme,
            themeDtos,
            quests
        );
    }

    @Transactional
    public LevelOverviewResponse selectTheme(String themeId) {
        User me = getAuthenticatedUser();
        String trimmed = themeId == null ? "" : themeId.trim();
        ThemeSpec spec = THEMES.stream()
            .filter(t -> t.id().equals(trimmed))
            .findFirst()
            .orElseThrow(() -> new ResourceNotFoundException("Theme not found: " + trimmed));

        LevelOverviewResponse current = getOverview();
        if (current.level() < spec.unlockLevel()) {
            throw new ConflictException("Reach Level " + spec.unlockLevel() + " to unlock " + spec.name() + ".");
        }

        UserLevelProgress progress = progressRepository.findByUserId(me.getId())
            .orElseGet(() -> UserLevelProgress.builder().user(me).build());
        progress.setSelectedTheme(spec.id());
        progress.setUpdatedAt(Instant.now());
        progressRepository.save(progress);

        return getOverview();
    }
}
