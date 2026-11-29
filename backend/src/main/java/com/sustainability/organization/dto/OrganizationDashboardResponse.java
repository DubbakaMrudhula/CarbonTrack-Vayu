package com.sustainability.organization.dto;

import java.math.BigDecimal;
import java.util.List;

public record OrganizationDashboardResponse(
    boolean available,
    String reason,
    String month,
    long memberCount,
    long sharingMemberCount,
    BigDecimal teamTotalKg,
    List<OrgCategoryBreakdownDto> byCategory,
    BigDecimal averageKgPerSharingMember,
    BigDecimal changeVsPreviousMonthPct,
    List<OrgTrendPointDto> trend,
    List<OrgEmployeeRowDto> perEmployee
) {}
