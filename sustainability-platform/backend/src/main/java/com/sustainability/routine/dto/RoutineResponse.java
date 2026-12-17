package com.sustainability.routine.dto;

import com.sustainability.emission.entity.ActivityCategory;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public record RoutineResponse(
    Long id,
    String name,
    ActivityCategory category,
    String activityType,
    String displayName,
    String displayNameHi,
    String displayNameTe,
    String unit,
    BigDecimal quantity,
    List<String> daysOfWeek,
    boolean autoLog,
    boolean active,
    boolean factorAvailable,
    LocalDate nextDueDate,
    boolean dueToday,
    boolean loggedToday,
    Instant createdAt
) {}
