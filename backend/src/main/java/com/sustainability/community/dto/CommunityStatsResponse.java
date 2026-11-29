package com.sustainability.community.dto;

import com.sustainability.emission.entity.ActivityCategory;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

public record CommunityStatsResponse(
    boolean available,
    String reason,
    Integer activeUserCount,
    BigDecimal overallDailyAvgKg,
    Map<ActivityCategory, BigDecimal> categoryDailyAverages,
    List<ModeGroupShareDto> topModeGroups
) {}
