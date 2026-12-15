package com.sustainability.explore.controller;

import com.sustainability.explore.dto.ExploreDtos.BudgetTodayResponse;
import com.sustainability.explore.dto.ExploreDtos.DayReplayResponse;
import com.sustainability.explore.dto.ExploreDtos.GardenResponse;
import com.sustainability.explore.dto.ExploreDtos.HeatmapResponse;
import com.sustainability.explore.service.ExploreService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

@RestController
public class ExploreController {

    private final ExploreService exploreService;

    public ExploreController(ExploreService exploreService) {
        this.exploreService = exploreService;
    }

    @GetMapping("/api/analytics/heatmap")
    public ResponseEntity<HeatmapResponse> getHeatmap(@RequestParam(required = false) Integer year) {
        return ResponseEntity.ok(exploreService.getHeatmap(year));
    }

    @GetMapping("/api/analytics/day")
    public ResponseEntity<DayReplayResponse> getDayReplay(
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        return ResponseEntity.ok(exploreService.getDayReplay(date));
    }

    @GetMapping("/api/garden")
    public ResponseEntity<GardenResponse> getGarden(
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        return ResponseEntity.ok(exploreService.getGarden(date));
    }

    @GetMapping("/api/budget/today")
    public ResponseEntity<BudgetTodayResponse> getBudgetToday(
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        return ResponseEntity.ok(exploreService.getBudgetToday(date));
    }
}
