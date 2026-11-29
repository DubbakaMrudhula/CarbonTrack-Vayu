package com.sustainability.routine.dto;

import jakarta.validation.constraints.NotNull;

public record ToggleRoutineActiveRequest(
    @NotNull(message = "Active flag is required")
    Boolean active
) {}
