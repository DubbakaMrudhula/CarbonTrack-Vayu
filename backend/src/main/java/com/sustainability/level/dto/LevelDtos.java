package com.sustainability.level.dto;

import jakarta.validation.constraints.NotBlank;

import java.util.List;

public final class LevelDtos {

    private LevelDtos() {}

    public record CosmeticThemeDto(
        String id,
        String name,
        String description,
        int unlockLevel,
        boolean unlocked,
        boolean selected,
        String primaryHex
    ) {}

    public record SeasonalQuestDto(
        String id,
        String title,
        String description,
        int progress,
        int target,
        int xpReward,
        boolean completed
    ) {}

    public record LevelOverviewResponse(
        int level,
        String levelTitle,
        int totalXp,
        int currentLevelXp,
        int nextLevelXp,
        String selectedTheme,
        List<CosmeticThemeDto> themes,
        List<SeasonalQuestDto> seasonalQuests
    ) {}

    public record SelectThemeRequest(
        @NotBlank(message = "Theme id is required")
        String themeId
    ) {}
}
