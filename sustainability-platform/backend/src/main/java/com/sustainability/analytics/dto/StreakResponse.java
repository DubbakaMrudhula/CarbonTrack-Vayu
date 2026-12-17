package com.sustainability.analytics.dto;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record StreakResponse(
    int currentStreak,
    int longestStreak,
    List<StreakDayDto> days
) implements Serializable {
    public record StreakDayDto(LocalDate date, boolean logged, BigDecimal totalKgCo2e) implements Serializable {}
}

