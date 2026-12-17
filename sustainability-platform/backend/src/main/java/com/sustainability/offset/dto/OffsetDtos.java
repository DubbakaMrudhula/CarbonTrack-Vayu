package com.sustainability.offset.dto;

import jakarta.validation.constraints.NotBlank;

import java.time.Instant;
import java.util.List;

public final class OffsetDtos {

    private OffsetDtos() {}

    public record ClaimOffsetMilestoneRequest(
        @NotBlank(message = "Milestone code is required")
        String milestoneCode
    ) {}

    public record OffsetMilestoneDto(
        String code,
        String title,
        String description,
        int treesPlanted,
        double requiredCreditKg,
        boolean unlocked,
        boolean claimed
    ) {}

    public record OffsetPledgeDto(
        Long id,
        String milestoneCode,
        String title,
        int treesPlanted,
        double co2eSavedKg,
        String certificateCode,
        Instant claimedAt,
        String recipientName
    ) {}

    public record OffsetSummaryResponse(
        double earnedCreditKg,
        int earnedBadgesCount,
        long activityCount,
        int totalTreesPlanted,
        double totalCo2eOffsetKg,
        List<OffsetMilestoneDto> milestones,
        List<OffsetPledgeDto> claimedPledges
    ) {}
}
