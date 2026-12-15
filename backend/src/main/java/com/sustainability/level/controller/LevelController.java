package com.sustainability.level.controller;

import com.sustainability.level.dto.LevelDtos.LevelOverviewResponse;
import com.sustainability.level.dto.LevelDtos.SelectThemeRequest;
import com.sustainability.level.service.LevelService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/levels")
public class LevelController {

    private final LevelService levelService;

    public LevelController(LevelService levelService) {
        this.levelService = levelService;
    }

    @GetMapping
    public ResponseEntity<LevelOverviewResponse> getOverview() {
        return ResponseEntity.ok(levelService.getOverview());
    }

    @PutMapping("/theme")
    public ResponseEntity<LevelOverviewResponse> selectTheme(@Valid @RequestBody SelectThemeRequest request) {
        return ResponseEntity.ok(levelService.selectTheme(request.themeId()));
    }
}
