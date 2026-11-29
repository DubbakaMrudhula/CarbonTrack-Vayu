package com.sustainability.admin.dto;

import java.time.Instant;

public record AdminCommunityProfileDto(
    Long userId,
    String username,
    boolean leaderboardOptIn,
    boolean hiddenByAdmin,
    String hiddenReason,
    Instant optedInAt,
    Instant createdAt
) {}
