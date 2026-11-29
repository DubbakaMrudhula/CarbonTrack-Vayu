package com.sustainability.planner.dto;

import com.sustainability.emission.entity.ActivityCategory;

import java.math.BigDecimal;
import java.util.List;

public record ModeComparisonResponse(
    ActivityCategory category,
    BigDecimal distance,
    String unit,
    List<ModeComparisonRowDto> rows,
    List<String> assumptions,
    String message
) {
    public ModeComparisonResponse(
        BigDecimal distance,
        String unit,
        List<ModeComparisonRowDto> rows,
        List<String> assumptions,
        String message
    ) {
        this(ActivityCategory.TRANSPORTATION, distance, unit, rows, assumptions, message);
    }
}
