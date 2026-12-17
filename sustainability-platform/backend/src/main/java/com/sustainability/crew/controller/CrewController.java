package com.sustainability.crew.controller;

import com.sustainability.crew.dto.CrewDtos.CrewDetailDto;
import com.sustainability.crew.dto.CrewDtos.CrewSummaryDto;
import com.sustainability.crew.dto.CrewDtos.CrewWeekAggregateDto;
import com.sustainability.crew.dto.CrewDtos.CreateCrewRequest;
import com.sustainability.crew.dto.CrewDtos.JoinCrewRequest;
import com.sustainability.crew.dto.CrewDtos.RegenerateCodeDto;
import com.sustainability.crew.dto.CrewDtos.SetCrewChallengeRequest;
import com.sustainability.crew.dto.CrewDtos.UpdateMemberRequest;
import com.sustainability.crew.service.CrewService;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/crews")
public class CrewController {

    private final CrewService crewService;

    public CrewController(CrewService crewService) {
        this.crewService = crewService;
    }

    @GetMapping
    public ResponseEntity<List<CrewSummaryDto>> listMyCrews() {
        return ResponseEntity.ok(crewService.listMyCrews());
    }

    @PostMapping
    public ResponseEntity<CrewDetailDto> createCrew(@Valid @RequestBody CreateCrewRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(crewService.createCrew(request));
    }

    @PostMapping("/join")
    public ResponseEntity<CrewDetailDto> joinCrew(@RequestBody JoinCrewRequest request) {
        return ResponseEntity.ok(crewService.joinCrew(request));
    }

    @GetMapping("/{id}")
    public ResponseEntity<CrewDetailDto> getCrewDetail(@PathVariable Long id) {
        return ResponseEntity.ok(crewService.getCrewDetail(id));
    }

    @PatchMapping("/{id}/me")
    public ResponseEntity<CrewDetailDto> updateMySettings(
        @PathVariable Long id,
        @Valid @RequestBody UpdateMemberRequest request
    ) {
        return ResponseEntity.ok(crewService.updateMySettings(id, request));
    }

    @DeleteMapping("/{id}/me")
    public ResponseEntity<Void> leaveCrew(@PathVariable Long id) {
        crewService.leaveCrew(id);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/{id}/members/{memberId}")
    public ResponseEntity<Void> removeMember(
        @PathVariable Long id,
        @PathVariable Long memberId
    ) {
        crewService.removeMember(id, memberId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/regenerate-code")
    public ResponseEntity<RegenerateCodeDto> regenerateInviteCode(@PathVariable Long id) {
        return ResponseEntity.ok(crewService.regenerateInviteCode(id));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteCrew(@PathVariable Long id) {
        crewService.deleteCrew(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{id}/week")
    public ResponseEntity<CrewWeekAggregateDto> getWeekAggregate(
        @PathVariable Long id,
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate weekStart
    ) {
        return ResponseEntity.ok(crewService.getWeekAggregate(id, weekStart));
    }

    @PutMapping("/{id}/challenge")
    public ResponseEntity<CrewWeekAggregateDto> setCrewChallenge(
        @PathVariable Long id,
        @Valid @RequestBody SetCrewChallengeRequest request
    ) {
        return ResponseEntity.ok(crewService.setCrewChallenge(id, request));
    }
}
