package com.sustainability.emission.controller;

import com.sustainability.emission.dto.EmissionFactorResponse;
import com.sustainability.emission.service.EmissionFactorService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/public")
public class PublicEmissionFactorController {

    private final EmissionFactorService emissionFactorService;

    public PublicEmissionFactorController(EmissionFactorService emissionFactorService) {
        this.emissionFactorService = emissionFactorService;
    }

    @GetMapping("/emission-factors")
    public ResponseEntity<List<EmissionFactorResponse>> listPublicEmissionFactors() {
        return ResponseEntity.ok(emissionFactorService.listPublicVerifiedFactors());
    }
}
