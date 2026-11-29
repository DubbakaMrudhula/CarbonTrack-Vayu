package com.sustainability.organization.dto;

import com.sustainability.emission.entity.ActivityCategory;

import java.math.BigDecimal;
import java.util.Map;

public record OrgEmployeeRowDto(
    Long memberId,
    String displayName,
    BigDecimal totalKg,
    Map<ActivityCategory, BigDecimal> byCategory,
    int daysLogged,
    BigDecimal differenceFromTeamAverageKg
) {}
