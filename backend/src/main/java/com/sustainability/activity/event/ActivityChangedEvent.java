package com.sustainability.activity.event;

import java.time.LocalDate;

public record ActivityChangedEvent(
    Long userId,
    LocalDate logDate,
    ActivityChangeType type
) {}

