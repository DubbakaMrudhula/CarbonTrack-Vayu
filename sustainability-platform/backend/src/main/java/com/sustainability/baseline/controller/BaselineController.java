package com.sustainability.baseline.controller;

import com.sustainability.baseline.dto.BaselineRequest;
import com.sustainability.baseline.dto.BaselineResponse;
import com.sustainability.baseline.service.BaselineService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/baseline")
public class BaselineController {

    private final BaselineService baselineService;

    public BaselineController(BaselineService baselineService) {
        this.baselineService = baselineService;
    }

    @GetMapping
    public ResponseEntity<BaselineResponse> getBaseline() {
        return baselineService.getBaseline()
            .map(ResponseEntity::ok)
            .orElseGet(() -> ResponseEntity.noContent().build());
    }

    @PostMapping
    public ResponseEntity<BaselineResponse> saveBaseline(@Valid @RequestBody BaselineRequest request) {
        return ResponseEntity.ok(baselineService.saveBaseline(request));
    }

    @DeleteMapping
    public ResponseEntity<Void> deleteBaseline() {
        baselineService.deleteBaseline();
        return ResponseEntity.noContent().build();
    }

    @PatchMapping("/dismiss")
    public ResponseEntity<Void> dismissPrompt() {
        baselineService.dismissPrompt();
        return ResponseEntity.noContent().build();
    }
}
