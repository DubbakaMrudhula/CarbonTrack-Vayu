package com.sustainability.badge.dto;

import java.math.BigDecimal;
import java.time.Instant;

public record BadgeResponse(
    Long id,
    String code,
    String name,
    String description,
    boolean earned,
    Instant earnedAt,
    BigDecimal currentProgress,
    BigDecimal targetProgress
) {}

