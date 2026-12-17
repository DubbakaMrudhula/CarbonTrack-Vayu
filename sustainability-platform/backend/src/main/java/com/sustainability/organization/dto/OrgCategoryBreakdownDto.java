package com.sustainability.organization.dto;

import com.sustainability.emission.entity.ActivityCategory;

import java.math.BigDecimal;

public record OrgCategoryBreakdownDto(
    ActivityCategory category,
    BigDecimal kg,
    BigDecimal share
) {}
