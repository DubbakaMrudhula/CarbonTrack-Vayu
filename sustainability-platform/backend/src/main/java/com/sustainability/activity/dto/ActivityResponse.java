package com.sustainability.activity.dto;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.fasterxml.jackson.annotation.JsonIgnore;
import com.sustainability.activity.entity.ActivitySource;
import com.sustainability.emission.entity.ActivityCategory;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;

/**
 * Public response DTO for activity entries.
 * Includes the factor snapshot used at log time, localized names, source, and published source metadata.
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ActivityResponse {

    private Long id;
    private ActivityCategory category;
    private String activityType;
    private String displayName;
    private String displayNameHi;
    private String displayNameTe;
    private BigDecimal quantity;
    private String unit;
    private BigDecimal factorUsed;
    private String factorUnitLabel;
    private String sourceName;
    private String sourceYear;
    private BigDecimal emissionKgCo2e;
    private LocalDate logDate;
    @JsonFormat(shape = JsonFormat.Shape.STRING, pattern = "HH:mm")
    private LocalTime timeOfDay;
    private String notes;
    private ActivitySource source;
    private Long routineId;

    @JsonIgnore
    @Builder.Default
    private boolean idempotentReplay = false;
}
