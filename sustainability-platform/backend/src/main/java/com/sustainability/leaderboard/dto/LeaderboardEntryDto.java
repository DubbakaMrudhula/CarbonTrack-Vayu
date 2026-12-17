package com.sustainability.leaderboard.dto;

import com.sustainability.community.dto.HabitDto;
import com.sustainability.community.dto.PublicBadgeDto;
import com.sustainability.emission.entity.ActivityCategory;

import java.math.BigDecimal;
import java.util.List;

public record LeaderboardEntryDto(
    int rank,
    String username,
    BigDecimal avgKgPerLoggedDay,
    int daysLogged,
    Integer badgeCount,
    List<PublicBadgeDto> badges,
    List<ActivityCategory> strengths,
    List<HabitDto> habits
) {}
