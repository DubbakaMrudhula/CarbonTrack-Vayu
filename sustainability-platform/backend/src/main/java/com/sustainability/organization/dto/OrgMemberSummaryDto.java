package com.sustainability.organization.dto;

import com.sustainability.organization.entity.OrganizationRole;

import java.time.Instant;

public record OrgMemberSummaryDto(
    Long id,
    String displayName,
    OrganizationRole role,
    boolean shareWithOrg,
    Instant joinedAt
) {}
