package com.sustainability.admin.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.sustainability.emission.entity.ActivityCategory;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.Instant;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@JsonInclude(JsonInclude.Include.NON_NULL)
public class AdminEmissionFactorResponse {

    private Long id;
    private ActivityCategory category;
    private String activityType;
    private String displayName;
    private String displayNameHi;
    private String displayNameTe;
    private String unit;
    private BigDecimal factorKgCo2e;
    private BigDecimal maxQuantity;
    private String sourceName;
    private String sourceYear;
    private String sourceUrl;
    private boolean verified;
    private boolean active;
    private String modeGroup;
    private Integer sortOrder;
    private boolean inUse;
    private Instant createdAt;
    private Instant updatedAt;
    private String message;
}

