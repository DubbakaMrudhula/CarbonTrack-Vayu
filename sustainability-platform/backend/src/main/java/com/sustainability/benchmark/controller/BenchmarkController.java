package com.sustainability.benchmark.controller;

import com.sustainability.benchmark.dto.BenchmarkResponse;
import com.sustainability.benchmark.service.BenchmarkService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/benchmark")
@PreAuthorize("hasRole('USER')")
public class BenchmarkController {

    private final BenchmarkService benchmarkService;

    public BenchmarkController(BenchmarkService benchmarkService) {
        this.benchmarkService = benchmarkService;
    }

    @GetMapping
    public ResponseEntity<BenchmarkResponse> getBenchmark(
        @RequestParam(defaultValue = "30") int days
    ) {
        return ResponseEntity.ok(benchmarkService.getBenchmark(days));
    }
}

