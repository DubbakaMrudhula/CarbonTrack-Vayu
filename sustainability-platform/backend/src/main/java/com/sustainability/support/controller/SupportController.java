package com.sustainability.support.controller;

import com.sustainability.support.dto.SupportDtos.CreateSupportTicketRequest;
import com.sustainability.support.dto.SupportDtos.SupportTicketResponse;
import com.sustainability.support.service.SupportTicketService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/support/tickets")
@PreAuthorize("hasAnyRole('USER', 'ORGANIZATION')")
public class SupportController {

    private final SupportTicketService supportTicketService;

    public SupportController(SupportTicketService supportTicketService) {
        this.supportTicketService = supportTicketService;
    }

    @PostMapping
    public ResponseEntity<SupportTicketResponse> createTicket(
        @Valid @RequestBody CreateSupportTicketRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(supportTicketService.createTicket(request));
    }

    @GetMapping
    public ResponseEntity<List<SupportTicketResponse>> listMyTickets() {
        return ResponseEntity.ok(supportTicketService.listMyTickets());
    }

    @GetMapping("/{id}")
    public ResponseEntity<SupportTicketResponse> getMyTicket(@PathVariable Long id) {
        return ResponseEntity.ok(supportTicketService.getMyTicket(id));
    }
}
