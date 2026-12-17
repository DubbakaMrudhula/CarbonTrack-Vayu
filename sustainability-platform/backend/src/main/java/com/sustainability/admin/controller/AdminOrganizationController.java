package com.sustainability.admin.controller;

import com.sustainability.admin.dto.AdminOrgVerificationDtos.AdminOrgVerificationDocResponse;
import com.sustainability.admin.dto.AdminOrgVerificationDtos.ReviewOrgVerificationRequest;
import com.sustainability.admin.dto.AdminOrganizationListDto;
import com.sustainability.admin.dto.CreateOrganizationRequest;
import com.sustainability.admin.dto.CreatedOrganizationResponse;
import com.sustainability.admin.dto.RegenerateInviteCodeResponse;
import com.sustainability.admin.service.AdminOrganizationService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/admin/organizations")
@PreAuthorize("hasRole('ADMIN')")
public class AdminOrganizationController {

    private final AdminOrganizationService adminOrganizationService;

    public AdminOrganizationController(AdminOrganizationService adminOrganizationService) {
        this.adminOrganizationService = adminOrganizationService;
    }

    @GetMapping
    public ResponseEntity<List<AdminOrganizationListDto>> listOrganizations() {
        return ResponseEntity.ok(adminOrganizationService.listOrganizations());
    }

    @PostMapping
    public ResponseEntity<CreatedOrganizationResponse> createOrganization(@RequestBody CreateOrganizationRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(adminOrganizationService.createOrganization(request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteOrganization(@PathVariable Long id) {
        adminOrganizationService.deleteOrganization(id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/regenerate-manager-code")
    public ResponseEntity<RegenerateInviteCodeResponse> regenerateManagerCode(@PathVariable Long id) {
        return ResponseEntity.ok(adminOrganizationService.regenerateManagerCode(id));
    }

    @GetMapping("/{id}/verification-document")
    public ResponseEntity<AdminOrgVerificationDocResponse> getVerificationDocument(@PathVariable Long id) {
        return ResponseEntity.ok(adminOrganizationService.getVerificationDocument(id));
    }

    @PatchMapping("/{id}/verification")
    public ResponseEntity<AdminOrganizationListDto> reviewVerification(
        @PathVariable Long id,
        @Valid @RequestBody ReviewOrgVerificationRequest request
    ) {
        return ResponseEntity.ok(adminOrganizationService.reviewVerification(id, request));
    }
}
