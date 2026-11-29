package com.sustainability.community.dto;

import com.sustainability.emission.entity.ActivityCategory;

import java.math.BigDecimal;
import java.util.List;

public record PublicProfileResponse(
    String username,
    String memberSince,
    Integer rank,
    BigDecimal avgKgPerLoggedDay,
    List<PublicBadgeDto> badges,
    List<ActivityCategory> strengths,
    List<HabitDto> habits,
    List<HabitTipDto> tips
) {}
