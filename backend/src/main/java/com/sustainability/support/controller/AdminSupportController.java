package com.sustainability.support.controller;

import com.sustainability.support.dto.SupportDtos.ReplySupportTicketRequest;
import com.sustainability.support.dto.SupportDtos.SupportTicketResponse;
import com.sustainability.support.service.SupportTicketService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/admin/support/tickets")
@PreAuthorize("hasRole('ADMIN')")
public class AdminSupportController {

    private final SupportTicketService supportTicketService;

    public AdminSupportController(SupportTicketService supportTicketService) {
        this.supportTicketService = supportTicketService;
    }

    @GetMapping
    public ResponseEntity<List<SupportTicketResponse>> listAllTickets(
        @RequestParam(required = false) String status
    ) {
        return ResponseEntity.ok(supportTicketService.listAdminTickets(status));
    }

    @PatchMapping("/{id}/reply")
    public ResponseEntity<SupportTicketResponse> replyTicket(
        @PathVariable Long id,
        @Valid @RequestBody ReplySupportTicketRequest request
    ) {
        return ResponseEntity.ok(supportTicketService.replyTicket(id, request));
    }
}
