package com.sustainability.organization.controller;

import com.sustainability.organization.dto.OrgMemberSummaryDto;
import com.sustainability.organization.dto.OrgPortalDtos.OrgPortalSummaryResponse;
import com.sustainability.organization.dto.OrgPortalDtos.OrgVerificationResponse;
import com.sustainability.organization.dto.OrgPortalDtos.SendOrgInviteEmailRequest;
import com.sustainability.organization.dto.OrgPortalDtos.SendOrgInviteEmailResponse;
import com.sustainability.organization.dto.OrgPortalDtos.SubmitOrgVerificationRequest;
import com.sustainability.organization.dto.OrgPortalDtos.UpdateOrgPortalProfileRequest;
import com.sustainability.organization.dto.OrganizationDashboardResponse;
import com.sustainability.organization.service.OrgPortalService;
import com.sustainability.organization.service.OrganizationCsvExporter;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/org-portal")
@PreAuthorize("hasRole('ORGANIZATION')")
public class OrgPortalController {

    private final OrgPortalService orgPortalService;
    private final OrganizationCsvExporter csvExporter;

    public OrgPortalController(OrgPortalService orgPortalService, OrganizationCsvExporter csvExporter) {
        this.orgPortalService = orgPortalService;
        this.csvExporter = csvExporter;
    }

    @GetMapping("/summary")
    public ResponseEntity<OrgPortalSummaryResponse> getSummary() {
        return ResponseEntity.ok(orgPortalService.getSummary());
    }

    @PatchMapping("/summary")
    public ResponseEntity<OrgPortalSummaryResponse> updateSummary(
        @Valid @RequestBody UpdateOrgPortalProfileRequest request
    ) {
        return ResponseEntity.ok(orgPortalService.updateProfile(request));
    }

    @GetMapping("/verification")
    public ResponseEntity<OrgVerificationResponse> getVerification() {
        return ResponseEntity.ok(orgPortalService.getVerification());
    }

    @PostMapping("/verification")
    public ResponseEntity<OrgVerificationResponse> submitVerification(
        @Valid @RequestBody SubmitOrgVerificationRequest request
    ) {
        return ResponseEntity.ok(orgPortalService.submitVerification(request));
    }

    @GetMapping("/members")
    public ResponseEntity<List<OrgMemberSummaryDto>> listMembers() {
        return ResponseEntity.ok(orgPortalService.listMembers());
    }

    @DeleteMapping("/members/{memberId}")
    public ResponseEntity<Void> removeMember(@PathVariable Long memberId) {
        orgPortalService.removeMember(memberId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/regenerate-member-code")
    public ResponseEntity<Map<String, String>> regenerateMemberCode() {
        return ResponseEntity.ok(orgPortalService.regenerateMemberCode());
    }

    @PostMapping("/regenerate-manager-code")
    public ResponseEntity<Map<String, String>> regenerateManagerCode() {
        return ResponseEntity.ok(orgPortalService.regenerateManagerCode());
    }

    @PostMapping("/invite-email")
    public ResponseEntity<SendOrgInviteEmailResponse> sendInviteEmail(
        @Valid @RequestBody SendOrgInviteEmailRequest request
    ) {
        return ResponseEntity.ok(orgPortalService.sendInviteEmail(request));
    }

    @GetMapping("/dashboard")
    public ResponseEntity<OrganizationDashboardResponse> getDashboard(
        @RequestParam(required = false) String month
    ) {
        return ResponseEntity.ok(orgPortalService.getDashboard(month));
    }

    @GetMapping("/dashboard/export")
    public ResponseEntity<byte[]> exportDashboardCsv(@RequestParam(required = false) String month) {
        OrganizationDashboardResponse dashboard = orgPortalService.requireAvailableDashboardForExport(month);
        byte[] csvBytes = csvExporter.exportMonthlyCsv(dashboard);
        String filename = "vayu-org-" + dashboard.month() + ".csv";
        return ResponseEntity.ok()
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
            .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
            .body(csvBytes);
    }
}
