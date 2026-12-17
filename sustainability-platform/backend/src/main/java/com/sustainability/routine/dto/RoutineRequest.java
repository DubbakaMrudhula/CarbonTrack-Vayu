package com.sustainability.routine.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.util.List;

public record RoutineRequest(
    @NotBlank(message = "Routine name is required")
    @Size(max = 60, message = "Routine name must not exceed 60 characters")
    String name,

    @NotBlank(message = "Activity type is required")
    String activityType,

    @NotBlank(message = "Unit is required")
    String unit,

    @NotNull(message = "Quantity is required")
    @DecimalMin(value = "0.0", inclusive = false, message = "Quantity must be greater than 0")
    BigDecimal quantity,

    @NotEmpty(message = "Select at least one weekday")
    List<String> daysOfWeek,

    Boolean autoLog
) {}
