package com.sustainability.leaderboard.controller;

import com.sustainability.leaderboard.dto.LeaderboardMeResponse;
import com.sustainability.leaderboard.dto.LeaderboardResponse;
import com.sustainability.leaderboard.dto.LeaderboardWindow;
import com.sustainability.leaderboard.service.LeaderboardService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/leaderboard")
public class LeaderboardController {

    private final LeaderboardService leaderboardService;

    public LeaderboardController(LeaderboardService leaderboardService) {
        this.leaderboardService = leaderboardService;
    }

    @GetMapping
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<LeaderboardResponse> getLeaderboard(
        @RequestParam(defaultValue = "LAST_30_DAYS") LeaderboardWindow window,
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        LocalDate effectiveDate = leaderboardService.resolveDate(date);
        return ResponseEntity.ok(leaderboardService.getGlobalLeaderboard(window, effectiveDate));
    }

    @GetMapping("/me")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<LeaderboardMeResponse> getMyStanding(
        @RequestParam(defaultValue = "LAST_30_DAYS") LeaderboardWindow window,
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        return ResponseEntity.ok(leaderboardService.getMyStanding(window, date));
    }
}
