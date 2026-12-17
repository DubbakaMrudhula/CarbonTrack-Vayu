package com.sustainability.challenge.controller;

import com.sustainability.challenge.dto.ChallengeDtos.ActiveChallengeDto;
import com.sustainability.challenge.dto.ChallengeDtos.AvailableChallengeDto;
import com.sustainability.challenge.dto.ChallengeDtos.ChallengeHistoryDto;
import com.sustainability.challenge.service.ChallengeService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/challenges")
public class ChallengeController {

    private final ChallengeService challengeService;

    public ChallengeController(ChallengeService challengeService) {
        this.challengeService = challengeService;
    }

    @GetMapping("/available")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<List<AvailableChallengeDto>> getAvailableChallenges(
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        return ResponseEntity.ok(challengeService.getAvailableChallenges(date));
    }

    @GetMapping("/current")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<List<ActiveChallengeDto>> getCurrentChallenges(
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        return ResponseEntity.ok(challengeService.getCurrentChallenges(date));
    }

    @GetMapping("/history")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<Page<ChallengeHistoryDto>> getChallengeHistory(
        @PageableDefault(size = 20) Pageable pageable
    ) {
        return ResponseEntity.ok(challengeService.getChallengeHistory(pageable));
    }

    @PostMapping("/{templateId}/join")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<Map<String, Object>> joinChallenge(
        @PathVariable Long templateId,
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        return ResponseEntity.ok(challengeService.joinWeeklyChallenge(templateId, date));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<Void> leaveChallenge(@PathVariable Long id) {
        challengeService.leaveChallenge(id);
        return ResponseEntity.noContent().build();
    }
}
