package com.sustainability.admin.dto;

import java.time.Instant;

public record CreatedOrganizationResponse(
    Long id,
    String name,
    String memberInviteCode,
    String managerInviteCode,
    Instant createdAt
) {}
