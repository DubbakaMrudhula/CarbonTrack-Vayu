package com.sustainability.organization.dto;

import com.sustainability.organization.entity.OrganizationRole;

import java.time.Instant;

public record OrganizationMineResponse(
    String name,
    OrganizationRole role,
    String displayName,
    boolean shareWithOrg,
    Instant joinedAt,
    long memberCount
) {}
