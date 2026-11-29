package com.sustainability.badge.controller;

import com.sustainability.badge.dto.BadgeResponse;
import com.sustainability.badge.service.BadgeService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/badges")
@PreAuthorize("hasRole('USER')")
public class BadgeController {

    private final BadgeService badgeService;

    public BadgeController(BadgeService badgeService) {
        this.badgeService = badgeService;
    }

    @GetMapping
    public ResponseEntity<List<BadgeResponse>> getBadges() {
        return ResponseEntity.ok(badgeService.getBadges());
    }
}

