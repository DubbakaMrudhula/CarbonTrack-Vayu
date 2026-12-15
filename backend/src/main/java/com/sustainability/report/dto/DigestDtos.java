package com.sustainability.report.dto;

import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.time.LocalDate;

public final class DigestDtos {

    private DigestDtos() {}

    public record EmailDigestPreferencesResponse(
        boolean emailReportsEnabled,
        LocalDate lastWeeklyDigestDate,
        String lastMonthlyDigestMonth
    ) {}

    public record UpdateEmailDigestPreferencesRequest(
        @NotNull(message = "emailReportsEnabled is required")
        Boolean emailReportsEnabled
    ) {}

    public record SendEmailDigestResponse(
        boolean sent,
        String emailStatus,
        String period,
        String recipientEmail,
        LocalDate fromDate,
        LocalDate toDate,
        int activityCount,
        BigDecimal totalKg,
        String attachmentFilename,
        String detailMessage
    ) {}
}
