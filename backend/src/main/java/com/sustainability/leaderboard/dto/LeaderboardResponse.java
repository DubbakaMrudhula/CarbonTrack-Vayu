package com.sustainability.leaderboard.dto;

import java.util.List;

public record LeaderboardResponse(
    boolean available,
    String reason,
    Integer participantCount,
    int windowDays,
    List<LeaderboardEntryDto> entries
) {}
