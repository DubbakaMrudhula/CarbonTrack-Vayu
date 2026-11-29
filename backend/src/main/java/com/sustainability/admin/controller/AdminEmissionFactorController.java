package com.sustainability.admin.controller;

import com.sustainability.admin.dto.AdminEmissionFactorRequest;
import com.sustainability.admin.dto.AdminEmissionFactorResponse;
import com.sustainability.admin.service.AdminEmissionFactorService;
import com.sustainability.emission.entity.ActivityCategory;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Administrative controller for emission factors.
 *
 * Deletion is intentionally unsupported: emission factors referenced by activity_logs
 * cannot be removed (ON DELETE RESTRICT), so factors are deactivated (active = false) instead.
 */
@RestController
@RequestMapping("/api/admin/emission-factors")
@PreAuthorize("hasRole('ADMIN')")
public class AdminEmissionFactorController {

    private final AdminEmissionFactorService adminEmissionFactorService;

    public AdminEmissionFactorController(AdminEmissionFactorService adminEmissionFactorService) {
        this.adminEmissionFactorService = adminEmissionFactorService;
    }

    @GetMapping
    public ResponseEntity<Page<AdminEmissionFactorResponse>> listFactors(
        @RequestParam(required = false) ActivityCategory category,
        @RequestParam(required = false) Boolean active,
        @RequestParam(required = false) Boolean verified,
        @RequestParam(required = false) String search,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size
    ) {
        PageRequest pageable = PageRequest.of(Math.max(0, page), Math.min(Math.max(1, size), 100));
        return ResponseEntity.ok(adminEmissionFactorService.listFactors(category, active, verified, search, pageable));
    }

    @GetMapping("/{id}")
    public ResponseEntity<AdminEmissionFactorResponse> getFactorById(@PathVariable Long id) {
        return ResponseEntity.ok(adminEmissionFactorService.getFactorById(id));
    }

    @PostMapping
    public ResponseEntity<AdminEmissionFactorResponse> createFactor(
        @Valid @RequestBody AdminEmissionFactorRequest request
    ) {
        AdminEmissionFactorResponse created = adminEmissionFactorService.createFactor(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PutMapping("/{id}")
    public ResponseEntity<AdminEmissionFactorResponse> updateFactor(
        @PathVariable Long id,
        @Valid @RequestBody AdminEmissionFactorRequest request
    ) {
        return ResponseEntity.ok(adminEmissionFactorService.updateFactor(id, request));
    }
}

