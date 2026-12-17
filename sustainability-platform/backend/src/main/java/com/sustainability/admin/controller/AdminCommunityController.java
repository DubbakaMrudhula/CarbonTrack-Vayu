package com.sustainability.admin.controller;

import com.sustainability.admin.dto.AdminCommunityProfileDto;
import com.sustainability.admin.dto.HideCommunityProfileRequest;
import com.sustainability.admin.dto.ResetUsernameResponse;
import com.sustainability.admin.service.AdminCommunityService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/community/profiles")
@PreAuthorize("hasRole('ADMIN')")
public class AdminCommunityController {

    private final AdminCommunityService adminCommunityService;

    public AdminCommunityController(AdminCommunityService adminCommunityService) {
        this.adminCommunityService = adminCommunityService;
    }

    @GetMapping
    public ResponseEntity<Page<AdminCommunityProfileDto>> listProfiles(
        @RequestParam(required = false) String search,
        @RequestParam(required = false) Boolean optedIn,
        @RequestParam(required = false) Boolean hidden,
        @PageableDefault(size = 20) Pageable pageable
    ) {
        return ResponseEntity.ok(adminCommunityService.listProfiles(search, optedIn, hidden, pageable));
    }

    @PatchMapping("/{userId}/hide")
    public ResponseEntity<AdminCommunityProfileDto> setHidden(
        @PathVariable Long userId,
        @RequestBody HideCommunityProfileRequest request
    ) {
        return ResponseEntity.ok(adminCommunityService.setHidden(userId, request));
    }

    @PostMapping("/{userId}/reset-username")
    public ResponseEntity<ResetUsernameResponse> resetUsername(@PathVariable Long userId) {
        return ResponseEntity.ok(adminCommunityService.resetUsername(userId));
    }
}
