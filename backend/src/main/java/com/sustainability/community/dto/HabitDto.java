package com.sustainability.community.dto;

import com.sustainability.emission.entity.ActivityCategory;

public record HabitDto(
    ActivityCategory category,
    String modeGroup,
    String shareBucket
) {}
