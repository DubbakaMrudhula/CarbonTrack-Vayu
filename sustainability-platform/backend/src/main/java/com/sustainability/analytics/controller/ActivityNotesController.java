package com.sustainability.analytics.controller;

import com.sustainability.analytics.dto.ActivityNoteResponse;
import com.sustainability.analytics.service.UnusualActivityService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/insights")
@PreAuthorize("hasRole('USER')")
public class ActivityNotesController {

    private final UnusualActivityService unusualActivityService;

    public ActivityNotesController(UnusualActivityService unusualActivityService) {
        this.unusualActivityService = unusualActivityService;
    }

    @GetMapping("/notes")
    public ResponseEntity<ActivityNoteResponse> getNotes(
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        return ResponseEntity.ok(unusualActivityService.getNotes(date));
    }
}
