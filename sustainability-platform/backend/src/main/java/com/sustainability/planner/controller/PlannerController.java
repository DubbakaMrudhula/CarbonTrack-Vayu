package com.sustainability.planner.controller;

import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.planner.dto.ModeComparisonResponse;
import com.sustainability.planner.dto.WhatIfRequest;
import com.sustainability.planner.dto.WhatIfResponse;
import com.sustainability.planner.dto.WhatIfSuggestionsResponse;
import com.sustainability.planner.service.ModeComparisonService;
import com.sustainability.planner.service.WhatIfService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;

@RestController
@RequestMapping("/api/planner")
@PreAuthorize("hasRole('USER')")
public class PlannerController {

    private final ModeComparisonService modeComparisonService;
    private final WhatIfService whatIfService;

    public PlannerController(ModeComparisonService modeComparisonService, WhatIfService whatIfService) {
        this.modeComparisonService = modeComparisonService;
        this.whatIfService = whatIfService;
    }

    @GetMapping("/compare")
    public ResponseEntity<ModeComparisonResponse> compare(
        @RequestParam(required = false) ActivityCategory category,
        @RequestParam(required = false) BigDecimal quantity,
        @RequestParam(required = false) BigDecimal distance,
        @RequestParam(required = false) String unit
    ) {
        BigDecimal resolvedQty = (quantity != null) ? quantity : distance;
        return ResponseEntity.ok(modeComparisonService.compare(category, resolvedQty, unit));
    }

    @GetMapping("/whatif/suggestions")
    public ResponseEntity<WhatIfSuggestionsResponse> suggestions(
        @RequestParam(required = false) ActivityCategory category
    ) {
        return ResponseEntity.ok(whatIfService.getSuggestions(category));
    }

    @PostMapping("/whatif")
    public ResponseEntity<WhatIfResponse> simulate(@Valid @RequestBody WhatIfRequest request) {
        return ResponseEntity.ok(whatIfService.simulate(request));
    }
}
