package com.sustainability.organization.controller;

import com.sustainability.organization.dto.JoinOrganizationRequest;
import com.sustainability.organization.dto.OrgMemberSummaryDto;
import com.sustainability.organization.dto.OrganizationDashboardResponse;
import com.sustainability.organization.dto.OrganizationMineResponse;
import com.sustainability.organization.dto.UpdateOrgMemberRequest;
import com.sustainability.organization.service.OrganizationCsvExporter;
import com.sustainability.organization.service.OrganizationService;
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

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/organizations")
public class OrganizationController {

    private final OrganizationService organizationService;
    private final OrganizationCsvExporter csvExporter;

    public OrganizationController(
        OrganizationService organizationService,
        OrganizationCsvExporter csvExporter
    ) {
        this.organizationService = organizationService;
        this.csvExporter = csvExporter;
    }

    @GetMapping("/mine")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<OrganizationMineResponse> getMine() {
        return organizationService.getMine()
            .map(ResponseEntity::ok)
            .orElseGet(() -> ResponseEntity.noContent().build());
    }

    @PostMapping("/join")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<OrganizationMineResponse> join(@RequestBody JoinOrganizationRequest request) {
        return ResponseEntity.ok(organizationService.join(request));
    }

    @PatchMapping("/mine/me")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<OrganizationMineResponse> updateMe(@RequestBody UpdateOrgMemberRequest request) {
        return ResponseEntity.ok(organizationService.updateMe(request));
    }

    @DeleteMapping("/mine/me")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<Void> leaveOrganization() {
        organizationService.leaveOrganization();
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/mine/members")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<List<OrgMemberSummaryDto>> listMembers() {
        return ResponseEntity.ok(organizationService.listMembers());
    }

    @DeleteMapping("/mine/members/{memberId}")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<Void> removeMember(@PathVariable Long memberId) {
        organizationService.removeMember(memberId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/mine/regenerate-member-code")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<Map<String, String>> regenerateMemberCode() {
        return ResponseEntity.ok(organizationService.regenerateMemberCode());
    }

    @GetMapping("/mine/dashboard")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<OrganizationDashboardResponse> getDashboard(
        @RequestParam(required = false) String month
    ) {
        return ResponseEntity.ok(organizationService.getDashboard(month));
    }

    @GetMapping("/mine/dashboard/export")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<byte[]> exportDashboardCsv(@RequestParam(required = false) String month) {
        OrganizationDashboardResponse dashboard = organizationService.requireAvailableDashboardForExport(month);
        byte[] csvBytes = csvExporter.exportMonthlyCsv(dashboard);
        String filename = "vayu-org-" + dashboard.month() + ".csv";

        return ResponseEntity.ok()
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
            .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
            .body(csvBytes);
    }
}
