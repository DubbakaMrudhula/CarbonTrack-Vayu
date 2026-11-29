package com.sustainability.analytics.controller;

import com.sustainability.analytics.dto.AnalyticsTotalsResponse;
import com.sustainability.analytics.dto.AnalyticsTrendResponse;
import com.sustainability.analytics.dto.PeriodCompareResponse;
import com.sustainability.analytics.dto.StreakResponse;
import com.sustainability.analytics.service.AnalyticsService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/analytics")
@PreAuthorize("hasRole('USER')")
public class AnalyticsController {

    private final AnalyticsService analyticsService;

    public AnalyticsController(AnalyticsService analyticsService) {
        this.analyticsService = analyticsService;
    }

    @GetMapping("/totals")
    public ResponseEntity<AnalyticsTotalsResponse> getTotals(
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
        @RequestParam(required = false) Integer days
    ) {
        LocalDate resolvedTo = (to != null) ? to : LocalDate.now();
        int windowDays = (days != null && days >= 1 && days <= 366) ? days : 30;
        LocalDate resolvedFrom = (from != null) ? from : resolvedTo.minusDays(windowDays - 1L);
        return ResponseEntity.ok(analyticsService.getTotals(resolvedFrom, resolvedTo));
    }

    @GetMapping("/trend")
    public ResponseEntity<AnalyticsTrendResponse> getTrend(
        @RequestParam(defaultValue = "DAILY") String granularity,
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
        @RequestParam(required = false) Integer days
    ) {
        LocalDate resolvedTo = (to != null) ? to : LocalDate.now();
        int windowDays = (days != null && days >= 1 && days <= 366) ? days : 30;
        LocalDate resolvedFrom = (from != null) ? from : resolvedTo.minusDays(windowDays - 1L);
        return ResponseEntity.ok(analyticsService.getTrend(granularity, resolvedFrom, resolvedTo));
    }

    @GetMapping("/period-compare")
    public ResponseEntity<PeriodCompareResponse> getPeriodCompare(
        @RequestParam(defaultValue = "WEEK") String period,
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        return ResponseEntity.ok(analyticsService.getPeriodCompare(period, date));
    }

    @GetMapping("/streak")
    public ResponseEntity<StreakResponse> getStreak(
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        return ResponseEntity.ok(analyticsService.getStreak(date));
    }
}

