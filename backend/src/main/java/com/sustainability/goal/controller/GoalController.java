package com.sustainability.goal.controller;

import com.sustainability.goal.dto.CreateGoalRequest;
import com.sustainability.goal.dto.GoalProgressResponse;
import com.sustainability.goal.dto.GoalResponse;
import com.sustainability.goal.service.GoalService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/goals")
@PreAuthorize("hasRole('USER')")
public class GoalController {

    private final GoalService goalService;

    public GoalController(GoalService goalService) {
        this.goalService = goalService;
    }

    @PostMapping
    public ResponseEntity<GoalResponse> createGoal(@Valid @RequestBody CreateGoalRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(goalService.createGoal(request));
    }

    @GetMapping
    public ResponseEntity<List<GoalResponse>> getGoalHistory() {
        return ResponseEntity.ok(goalService.getGoalHistory());
    }

    @GetMapping("/active")
    public ResponseEntity<GoalProgressResponse> getActiveGoal() {
        GoalProgressResponse response = goalService.getActiveGoal();
        if (response == null) {
            return ResponseEntity.noContent().build();
        }
        return ResponseEntity.ok(response);
    }

    @GetMapping("/{id}/progress")
    public ResponseEntity<GoalProgressResponse> getGoalProgress(@PathVariable Long id) {
        return ResponseEntity.ok(goalService.getGoalProgress(id));
    }

    @PatchMapping("/{id}/cancel")
    public ResponseEntity<GoalResponse> cancelGoal(@PathVariable Long id) {
        return ResponseEntity.ok(goalService.cancelGoal(id));
    }
}

