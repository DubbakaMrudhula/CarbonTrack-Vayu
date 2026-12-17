package com.sustainability.admin.controller;

import com.sustainability.admin.dto.AdminPlatformAnalyticsResponse;
import com.sustainability.admin.dto.AdminUserAnalyticsResponse;
import com.sustainability.admin.service.AdminAnalyticsService;
import com.sustainability.emission.entity.ActivityCategory;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/admin/analytics")
@PreAuthorize("hasRole('ADMIN')")
public class AdminAnalyticsController {

    private final AdminAnalyticsService adminAnalyticsService;

    public AdminAnalyticsController(AdminAnalyticsService adminAnalyticsService) {
        this.adminAnalyticsService = adminAnalyticsService;
    }

    @GetMapping("/summary")
    public ResponseEntity<AdminPlatformAnalyticsResponse> getPlatformAnalytics(
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
        @RequestParam(defaultValue = "DAILY") String granularity
    ) {
        return ResponseEntity.ok(
            adminAnalyticsService.getPlatformAnalytics(from, to, granularity)
        );
    }

    @GetMapping("/users/{userId}")
    public ResponseEntity<AdminUserAnalyticsResponse> getUserAnalytics(
        @PathVariable Long userId,
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
        @RequestParam(defaultValue = "DAILY") String granularity,
        @RequestParam(required = false) ActivityCategory category,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size
    ) {
        return ResponseEntity.ok(
            adminAnalyticsService.getUserAnalytics(userId, from, to, granularity, category, page, size)
        );
    }
}
