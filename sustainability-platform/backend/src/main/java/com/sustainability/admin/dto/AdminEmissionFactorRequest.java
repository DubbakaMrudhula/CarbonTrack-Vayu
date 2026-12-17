package com.sustainability.admin.dto;

import com.sustainability.emission.entity.ActivityCategory;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AdminEmissionFactorRequest {

    @NotNull(message = "Category is required")
    private ActivityCategory category;

    @NotBlank(message = "Activity type is required")
    @Size(max = 100, message = "Activity type must not exceed 100 characters")
    private String activityType;

    @NotBlank(message = "Display name is required")
    @Size(max = 255, message = "Display name must not exceed 255 characters")
    private String displayName;

    @Size(max = 120, message = "Hindi display name must not exceed 120 characters")
    private String displayNameHi;

    @Size(max = 120, message = "Telugu display name must not exceed 120 characters")
    private String displayNameTe;

    @NotBlank(message = "Unit is required")
    @Size(max = 50, message = "Unit must not exceed 50 characters")
    private String unit;

    @NotNull(message = "Emission factor is required")
    @DecimalMin(value = "0", message = "Emission factor must be zero or greater")
    @Digits(integer = 8, fraction = 6, message = "Emission factor can have at most 6 decimal places")
    private BigDecimal factorKgCo2e;

    @NotNull(message = "Max quantity is required")
    @DecimalMin(value = "0.0001", message = "Max quantity must be greater than zero")
    @Digits(integer = 8, fraction = 4, message = "Max quantity can have at most 4 decimal places")
    private BigDecimal maxQuantity;

    @Size(max = 255, message = "Source name must not exceed 255 characters")
    private String sourceName;

    @Size(max = 50, message = "Source year must not exceed 50 characters")
    private String sourceYear;

    private String sourceUrl;

    private boolean verified;

    private boolean active;

    @NotBlank(message = "Mode group is required")
    @Size(max = 60, message = "Mode group must not exceed 60 characters")
    private String modeGroup;

    @NotNull(message = "Sort order is required")
    @Min(value = 0, message = "Sort order must be zero or greater")
    private Integer sortOrder;
}

