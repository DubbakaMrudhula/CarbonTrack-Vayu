package com.sustainability.duel.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public final class DuelDtos {

    private DuelDtos() {}

    public record CreateDuelRequest(
        @NotBlank(message = "Opponent email is required")
        @Email(message = "Invalid opponent email format")
        String opponentEmail,

        @Size(max = 120, message = "Duel title cannot exceed 120 characters")
        String title
    ) {}

    public record DuelSummaryDto(
        Long id,
        String title,
        String status,
        LocalDate startDate,
        LocalDate endDate,
        Long challengerId,
        String challengerName,
        double challengerKg,
        Long opponentId,
        String opponentName,
        double opponentKg,
        Long winnerUserId,
        String winnerName,
        boolean incomingForMe,
        long daysRemaining
    ) {}

    public record StreakShieldDto(
        int shieldsAvailable,
        int shieldsUsed,
        Instant lastEarnedAt,
        Instant lastUsedAt
    ) {}

    public record DuelsOverviewResponse(
        List<DuelSummaryDto> duels,
        StreakShieldDto streakShield
    ) {}
}
