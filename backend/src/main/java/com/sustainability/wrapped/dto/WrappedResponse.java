package com.sustainability.wrapped.dto;

import com.sustainability.emission.entity.ActivityCategory;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

public record WrappedResponse(
    boolean available,
    String reason,
    String period,
    String value,
    LocalDate startDate,
    LocalDate endDate,
    BigDecimal totalKg,
    long activityCount,
    int daysLogged,
    int daysInPeriod,
    TopModeGroupDto topModeGroup,
    TopTypeDto topType,
    DayTotalDto lowestDay,
    DayTotalDto highestDay,
    int longestStreak,
    List<CategoryShareDto> categoryShares,
    int goalsCompleted,
    int challengesCompleted,
    List<BadgeEarnedDto> badgesEarned,
    EquivalentPetrolCarDto equivalentKmPetrolCar,
    BigDecimal changeVsPreviousPct,
    PersonaDto persona
) implements Serializable {

    public record TopModeGroupDto(
        String name,
        BigDecimal kg,
        BigDecimal sharePct
    ) implements Serializable {}

    public record TopTypeDto(
        String activityType,
        String displayName,
        String displayNameHi,
        String displayNameTe,
        BigDecimal kg,
        BigDecimal sharePct
    ) implements Serializable {}

    public record DayTotalDto(
        LocalDate date,
        BigDecimal totalKg
    ) implements Serializable {}

    public record CategoryShareDto(
        ActivityCategory category,
        BigDecimal kg,
        BigDecimal sharePct
    ) implements Serializable {}

    public record BadgeEarnedDto(
        String code,
        String name,
        Instant awardedAt
    ) implements Serializable {}

    public record EquivalentPetrolCarDto(
        BigDecimal km,
        BigDecimal factorKgPerKm,
        String sourceName,
        String sourceYear,
        String sourceUrl
    ) implements Serializable {}

    public record PersonaDto(
        String code,
        List<ReasonFactDto> reasons
    ) implements Serializable {}

    public record ReasonFactDto(
        String code,
        Map<String, Object> params
    ) implements Serializable {}
}
