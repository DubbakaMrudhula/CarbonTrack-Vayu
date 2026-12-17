package com.sustainability.support.controller;

import com.sustainability.support.dto.SupportDtos.EscalateSupportTicketRequest;
import com.sustainability.support.dto.SupportDtos.OrgReplySupportTicketRequest;
import com.sustainability.support.dto.SupportDtos.SupportTicketResponse;
import com.sustainability.support.service.SupportTicketService;
import jakarta.validation.Valid;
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

import java.util.List;

@RestController
@RequestMapping("/api/support/org/tickets")
@PreAuthorize("hasRole('ORGANIZATION')")
public class OrgSupportController {

    private final SupportTicketService supportTicketService;

    public OrgSupportController(SupportTicketService supportTicketService) {
        this.supportTicketService = supportTicketService;
    }

    @GetMapping
    public ResponseEntity<List<SupportTicketResponse>> listMemberTickets(
        @RequestParam(required = false) String status
    ) {
        return ResponseEntity.ok(supportTicketService.listOrganizationTickets(status));
    }

    @PatchMapping("/{id}/reply")
    public ResponseEntity<SupportTicketResponse> replyMemberTicket(
        @PathVariable Long id,
        @Valid @RequestBody OrgReplySupportTicketRequest request
    ) {
        return ResponseEntity.ok(supportTicketService.replyOrganizationTicket(id, request));
    }

    @PostMapping("/{id}/escalate")
    public ResponseEntity<SupportTicketResponse> escalateMemberTicket(
        @PathVariable Long id,
        @Valid @RequestBody(required = false) EscalateSupportTicketRequest request
    ) {
        return ResponseEntity.ok(supportTicketService.escalateTicketToAdmin(id, request));
    }
}
