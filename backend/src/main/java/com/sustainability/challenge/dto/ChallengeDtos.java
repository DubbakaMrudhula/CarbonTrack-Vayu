package com.sustainability.challenge.dto;

import com.sustainability.emission.entity.ActivityCategory;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Map;

public final class ChallengeDtos {

    private ChallengeDtos() {}

    public record AvailableChallengeDto(
        Long templateId,
        String code,
        ActivityCategory category,
        String ruleType,
        int target,
        Map<String, Object> ruleParams,
        boolean joinable,
        String reason,
        boolean alreadyJoined,
        BigDecimal referenceAverageKg
    ) {}

    public record ActiveChallengeDto(
        Long id,
        Long templateId,
        String code,
        ActivityCategory category,
        String ruleType,
        Map<String, Object> ruleParams,
        int progress,
        int target,
        String status,
        LocalDate weekStart,
        LocalDate weekEnd,
        Instant joinedAt,
        Instant completedAt,
        boolean canLeave
    ) {}

    public record ChallengeHistoryDto(
        Long id,
        Long templateId,
        String code,
        ActivityCategory category,
        String ruleType,
        int progress,
        int target,
        String status,
        LocalDate weekStart,
        LocalDate weekEnd,
        Instant completedAt
    ) {}
}
