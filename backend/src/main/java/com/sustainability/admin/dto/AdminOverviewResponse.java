package com.sustainability.admin.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AdminOverviewResponse {

    private long totalUsers;
    private long activeUsers;
    private long disabledUsers;
    private long totalActivities;
    private BigDecimal totalKgCo2e;
    private List<AdminCategoryOverviewDto> categoryBreakdown;
    private long activeFactors;
    private long inactiveFactors;
    private long unverifiedFactors;
}

