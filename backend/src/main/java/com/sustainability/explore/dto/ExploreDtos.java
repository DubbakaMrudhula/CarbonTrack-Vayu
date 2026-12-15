package com.sustainability.explore.dto;

import com.sustainability.emission.entity.ActivityCategory;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public final class ExploreDtos {

    private ExploreDtos() {}

    public record HeatmapDayDto(
        LocalDate date,
        BigDecimal totalKg,
        int count
    ) implements Serializable {}

    public record HeatmapResponse(
        int year,
        int registrationYear,
        int currentYear,
        BigDecimal yearTotalKg,
        int activeDaysCount,
        List<BigDecimal> quartiles,
        List<HeatmapDayDto> days
    ) implements Serializable {}

    public record DayReplayEntryDto(
        Long id,
        String name,
        String nameHi,
        String nameTe,
        String activityType,
        ActivityCategory category,
        BigDecimal kg,
        BigDecimal quantity,
        String unit,
        String timeOfDay
    ) {}

    public record DayReplayResponse(
        LocalDate date,
        BigDecimal totalKg,
        List<DayReplayEntryDto> entries
    ) {}

    public record GardenCellDto(
        LocalDate date,
        BigDecimal totalKg,
        String state
    ) {}

    public record GardenResponse(
        boolean available,
        String reason,
        LocalDate endDate,
        String referenceSource,
        BigDecimal referenceKg,
        List<GardenCellDto> cells
    ) {}

    public record BudgetTodayResponse(
        boolean available,
        String reason,
        LocalDate date,
        BigDecimal targetDailyKg,
        BigDecimal todayKg,
        BigDecimal remainingKg,
        BigDecimal overKg
    ) {}
}
