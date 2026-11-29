package com.sustainability.community.dto;

public record UpdateCommunityProfileRequest(
    String username,
    Boolean leaderboardOptIn,
    Boolean showBadges,
    Boolean showHabits,
    Boolean consentAccepted
) {}
