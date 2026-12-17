package com.sustainability.planner.dto;

import com.sustainability.emission.entity.ActivityCategory;

import java.math.BigDecimal;

public record WhatIfSuggestionDto(
    ActivityCategory category,
    String activityType,
    String displayName,
    String displayNameHi,
    String displayNameTe,
    BigDecimal averagePerWeek,
    String unit,
    BigDecimal totalKgCo2e
) {}
