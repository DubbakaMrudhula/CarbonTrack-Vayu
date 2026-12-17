package com.sustainability.community.dto;

import java.time.Instant;
import java.time.LocalDate;

public record CommunityMeResponse(
    String username,
    boolean leaderboardOptIn,
    boolean showBadges,
    boolean showHabits,
    boolean hiddenByAdmin,
    String hiddenReason,
    Instant optedInAt,
    Instant usernameChangedAt,
    LocalDate nextUsernameChangeDate
) {}
