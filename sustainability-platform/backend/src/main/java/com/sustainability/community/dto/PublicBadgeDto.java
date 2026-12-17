package com.sustainability.community.dto;

import java.time.Instant;

public record PublicBadgeDto(
    String code,
    String name,
    String description,
    Instant awardedAt
) {}
