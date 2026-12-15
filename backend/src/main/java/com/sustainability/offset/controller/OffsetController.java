package com.sustainability.offset.controller;

import com.sustainability.offset.dto.OffsetDtos.ClaimOffsetMilestoneRequest;
import com.sustainability.offset.dto.OffsetDtos.OffsetPledgeDto;
import com.sustainability.offset.dto.OffsetDtos.OffsetSummaryResponse;
import com.sustainability.offset.service.OffsetService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/offsets")
public class OffsetController {

    private final OffsetService offsetService;

    public OffsetController(OffsetService offsetService) {
        this.offsetService = offsetService;
    }

    @GetMapping("/summary")
    public ResponseEntity<OffsetSummaryResponse> getSummary() {
        return ResponseEntity.ok(offsetService.getSummary());
    }

    @PostMapping("/claim")
    public ResponseEntity<OffsetPledgeDto> claimMilestone(@Valid @RequestBody ClaimOffsetMilestoneRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(offsetService.claimMilestone(request));
    }
}
