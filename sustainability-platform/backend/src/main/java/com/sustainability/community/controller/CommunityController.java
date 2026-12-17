package com.sustainability.community.controller;

import com.sustainability.community.dto.CommunityChallengeResponse;
import com.sustainability.community.dto.CommunityMeResponse;
import com.sustainability.community.dto.CommunityStatsResponse;
import com.sustainability.community.dto.PublicProfileResponse;
import com.sustainability.community.dto.UpdateCommunityProfileRequest;
import com.sustainability.community.dto.UsernameAvailabilityResponse;
import com.sustainability.community.service.CommunityChallengeService;
import com.sustainability.community.service.CommunityService;
import com.sustainability.community.service.CommunityStatsService;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/community")
public class CommunityController {

    private final CommunityService communityService;
    private final CommunityStatsService communityStatsService;
    private final CommunityChallengeService communityChallengeService;

    public CommunityController(
        CommunityService communityService,
        CommunityStatsService communityStatsService,
        CommunityChallengeService communityChallengeService
    ) {
        this.communityService = communityService;
        this.communityStatsService = communityStatsService;
        this.communityChallengeService = communityChallengeService;
    }

    @GetMapping("/me")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<CommunityMeResponse> getMe() {
        return ResponseEntity.ok(communityService.getMe());
    }

    @PutMapping("/me")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<CommunityMeResponse> updateMe(@Valid @RequestBody UpdateCommunityProfileRequest request) {
        return ResponseEntity.ok(communityService.updateMe(request));
    }

    @GetMapping("/username-available")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<UsernameAvailabilityResponse> checkUsernameAvailable(@RequestParam String username) {
        return ResponseEntity.ok(communityService.checkUsernameAvailability(username));
    }

    @GetMapping("/profiles/{username}")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<PublicProfileResponse> getPublicProfile(
        @PathVariable String username,
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        return ResponseEntity.ok(communityService.getPublicProfile(username, date));
    }

    @GetMapping("/stats")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<CommunityStatsResponse> getStats(
        @RequestParam(defaultValue = "30") int days,
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        LocalDate effectiveDate = communityStatsService.resolveDate(date);
        return ResponseEntity.ok(communityStatsService.getCommunityStats(days, effectiveDate));
    }

    @GetMapping("/challenge")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<CommunityChallengeResponse> getWeeklyChallenge(
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        return ResponseEntity.ok(communityChallengeService.getWeeklyChallenge(date));
    }
}
