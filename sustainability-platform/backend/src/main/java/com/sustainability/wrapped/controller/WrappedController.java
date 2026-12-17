package com.sustainability.wrapped.controller;

import com.sustainability.wrapped.dto.WrappedResponse;
import com.sustainability.wrapped.service.WrappedService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/wrapped")
public class WrappedController {

    private final WrappedService wrappedService;

    public WrappedController(WrappedService wrappedService) {
        this.wrappedService = wrappedService;
    }

    @GetMapping
    public ResponseEntity<WrappedResponse> getWrapped(
        @RequestParam(defaultValue = "MONTH") String period,
        @RequestParam(required = false) String value
    ) {
        return ResponseEntity.ok(wrappedService.getWrapped(period, value));
    }
}
