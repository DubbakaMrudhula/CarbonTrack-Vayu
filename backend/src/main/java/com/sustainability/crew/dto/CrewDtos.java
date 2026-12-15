package com.sustainability.crew.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

public final class CrewDtos {

    private CrewDtos() {}

    public record CreateCrewRequest(
        @NotBlank(message = "Crew name is required")
        @Size(min = 3, max = 40, message = "Crew name must be between 3 and 40 characters")
        String name,
        @NotBlank(message = "Nickname is required")
        @Size(min = 2, max = 24, message = "Nickname must be between 2 and 24 characters")
        String nickname
    ) {}

    public record JoinCrewRequest(
        String inviteCode,
        String nickname
    ) {}

    public record UpdateMemberRequest(
        @Size(min = 2, max = 24, message = "Nickname must be between 2 and 24 characters")
        String nickname,
        Boolean shareTotals
    ) {}

    public record SetCrewChallengeRequest(
        @NotNull(message = "Challenge template id is required")
        Long templateId
    ) {}

    public record CrewSummaryDto(
        Long id,
        String name,
        int memberCount,
        boolean isOwner,
        String myNickname,
        boolean myShareTotals,
        String inviteCode
    ) {}

    public record CrewMemberPublicDto(
        Long id,
        String nickname,
        boolean isOwner
    ) {}

    public record CrewDetailDto(
        Long id,
        String name,
        int memberCount,
        boolean isOwner,
        String inviteCode,
        Long myMemberId,
        String myNickname,
        boolean myShareTotals,
        List<CrewMemberPublicDto> members
    ) {}

    public record CrewChallengeStatusDto(
        Long templateId,
        String code,
        String ruleType,
        int target,
        Map<String, Object> ruleParams,
        Integer completedCount,
        Integer sharingMemberCount
    ) {}

    public record CrewWeekAggregateDto(
        boolean available,
        String reason,
        LocalDate weekStart,
        LocalDate weekEnd,
        int sharingMemberCount,
        BigDecimal crewTotalKg,
        BigDecimal averageKgPerMemberPerDay,
        CrewChallengeStatusDto challenge
    ) {}

    public record RegenerateCodeDto(
        String inviteCode,
        Instant generatedAt
    ) {}
}
