package com.sustainability.admin.dto;

import java.time.Instant;

public record AdminOrganizationListDto(
    Long id,
    String name,
    long memberCount,
    Instant createdAt
) {}
