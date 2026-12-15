package com.sustainability.duel.controller;

import com.sustainability.duel.dto.DuelDtos.CreateDuelRequest;
import com.sustainability.duel.dto.DuelDtos.DuelSummaryDto;
import com.sustainability.duel.dto.DuelDtos.DuelsOverviewResponse;
import com.sustainability.duel.dto.DuelDtos.StreakShieldDto;
import com.sustainability.duel.service.DuelService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/duels")
public class DuelController {

    private final DuelService duelService;

    public DuelController(DuelService duelService) {
        this.duelService = duelService;
    }

    @GetMapping
    public ResponseEntity<DuelsOverviewResponse> getOverview() {
        return ResponseEntity.ok(duelService.getOverview());
    }

    @PostMapping
    public ResponseEntity<DuelSummaryDto> createDuel(@Valid @RequestBody CreateDuelRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(duelService.createDuel(request));
    }

    @PostMapping("/{id}/accept")
    public ResponseEntity<DuelSummaryDto> acceptDuel(@PathVariable Long id) {
        return ResponseEntity.ok(duelService.respondToDuel(id, true));
    }

    @PostMapping("/{id}/decline")
    public ResponseEntity<DuelSummaryDto> declineDuel(@PathVariable Long id) {
        return ResponseEntity.ok(duelService.respondToDuel(id, false));
    }

    @PostMapping("/streak-shields/earn")
    public ResponseEntity<StreakShieldDto> earnShield() {
        return ResponseEntity.ok(duelService.earnShieldFromOffset());
    }

    @PostMapping("/streak-shields/use")
    public ResponseEntity<StreakShieldDto> useShield() {
        return ResponseEntity.ok(duelService.useStreakShield());
    }
}
