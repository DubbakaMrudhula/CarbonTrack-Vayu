package com.sustainability.report.controller;

import com.sustainability.report.dto.DigestDtos.EmailDigestPreferencesResponse;
import com.sustainability.report.dto.DigestDtos.SendEmailDigestResponse;
import com.sustainability.report.dto.DigestDtos.UpdateEmailDigestPreferencesRequest;
import com.sustainability.report.service.UserEmailDigestService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/reports")
@PreAuthorize("hasRole('USER')")
public class EmailDigestController {

    private final UserEmailDigestService digestService;

    public EmailDigestController(UserEmailDigestService digestService) {
        this.digestService = digestService;
    }

    @GetMapping("/email-preferences")
    public ResponseEntity<EmailDigestPreferencesResponse> getPreferences() {
        return ResponseEntity.ok(digestService.getPreferences());
    }

    @PutMapping("/email-preferences")
    public ResponseEntity<EmailDigestPreferencesResponse> updatePreferences(
        @Valid @RequestBody UpdateEmailDigestPreferencesRequest request
    ) {
        return ResponseEntity.ok(digestService.updatePreferences(request));
    }

    @PostMapping("/email-digest/send")
    public ResponseEntity<SendEmailDigestResponse> sendDigestNow(
        @RequestParam(defaultValue = "WEEKLY") String period,
        @RequestParam(required = false) String month
    ) {
        return ResponseEntity.ok(digestService.sendManualDigest(period, month));
    }
}
