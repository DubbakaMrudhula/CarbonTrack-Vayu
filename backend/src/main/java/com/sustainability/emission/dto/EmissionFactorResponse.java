package com.sustainability.emission.dto;

import com.sustainability.emission.entity.ActivityCategory;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.io.Serializable;
import java.math.BigDecimal;

/**
 * Public response DTO for active emission factors.
 * Carries display metadata, factor value, and published citations for public transparency.
 * Internal admin flags (verified, active) and audit metadata are not exposed.
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class EmissionFactorResponse implements Serializable {

    private String activityType;
    private String displayName;
    private String displayNameHi;
    private String displayNameTe;
    private ActivityCategory category;
    private String unit;
    private BigDecimal factorKgCo2e;
    private BigDecimal maxQuantity;
    private String modeGroup;
    private Integer sortOrder;
    private String sourceName;
    private String sourceYear;
    private String sourceUrl;
}
