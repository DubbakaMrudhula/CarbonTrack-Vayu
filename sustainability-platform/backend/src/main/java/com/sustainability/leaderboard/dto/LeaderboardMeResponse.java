package com.sustainability.leaderboard.dto;

import java.math.BigDecimal;

public record LeaderboardMeResponse(
    boolean eligible,
    String reason,
    Integer rank,
    Integer participantCount,
    BigDecimal avgKgPerLoggedDay,
    BigDecimal lowerThanPct,
    Integer daysLogged,
    Integer daysNeeded
) {}
