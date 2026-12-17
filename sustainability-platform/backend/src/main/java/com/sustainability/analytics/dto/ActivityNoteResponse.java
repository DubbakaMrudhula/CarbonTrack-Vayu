package com.sustainability.analytics.dto;

import com.sustainability.emission.entity.ActivityCategory;

import java.math.BigDecimal;
import java.util.List;

public record ActivityNoteResponse(
    List<NoteItem> notes,
    String reason
) {
    public record NoteItem(
        ActivityCategory category,
        String direction,
        BigDecimal currentKg,
        BigDecimal averageKg,
        BigDecimal ratio,
        String message
    ) {}
}
