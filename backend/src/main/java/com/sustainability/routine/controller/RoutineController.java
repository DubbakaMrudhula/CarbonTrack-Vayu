package com.sustainability.routine.controller;

import com.sustainability.activity.dto.ActivityResponse;
import com.sustainability.routine.dto.RoutineRequest;
import com.sustainability.routine.dto.RoutineResponse;
import com.sustainability.routine.dto.ToggleRoutineActiveRequest;
import com.sustainability.routine.service.RoutineService;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/routines")
@PreAuthorize("hasRole('USER')")
public class RoutineController {

    private final RoutineService routineService;

    public RoutineController(RoutineService routineService) {
        this.routineService = routineService;
    }

    @GetMapping
    public ResponseEntity<List<RoutineResponse>> listRoutines() {
        return ResponseEntity.ok(routineService.listRoutines());
    }

    @PostMapping
    public ResponseEntity<RoutineResponse> createRoutine(@Valid @RequestBody RoutineRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(routineService.createRoutine(request));
    }

    @PutMapping("/{id}")
    public ResponseEntity<RoutineResponse> updateRoutine(
        @PathVariable Long id,
        @Valid @RequestBody RoutineRequest request
    ) {
        return ResponseEntity.ok(routineService.updateRoutine(id, request));
    }

    @PatchMapping("/{id}/active")
    public ResponseEntity<RoutineResponse> toggleActive(
        @PathVariable Long id,
        @Valid @RequestBody ToggleRoutineActiveRequest request
    ) {
        return ResponseEntity.ok(routineService.toggleActive(id, request.active()));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteRoutine(@PathVariable Long id) {
        routineService.deleteRoutine(id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/log")
    public ResponseEntity<ActivityResponse> logRoutine(
        @PathVariable Long id,
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(routineService.logRoutineNow(id, date));
    }
}
