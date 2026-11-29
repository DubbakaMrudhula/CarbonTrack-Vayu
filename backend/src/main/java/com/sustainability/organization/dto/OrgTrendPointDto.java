package com.sustainability.organization.dto;

import com.sustainability.emission.entity.ActivityCategory;

import java.math.BigDecimal;
import java.util.Map;

public record OrgTrendPointDto(
    String month,
    BigDecimal totalKg,
    Map<ActivityCategory, BigDecimal> byCategory
) {}
