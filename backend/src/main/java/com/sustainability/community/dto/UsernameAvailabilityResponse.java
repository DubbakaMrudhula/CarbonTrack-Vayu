package com.sustainability.community.dto;

public record UsernameAvailabilityResponse(
    boolean available,
    String reasonCode
) {}
