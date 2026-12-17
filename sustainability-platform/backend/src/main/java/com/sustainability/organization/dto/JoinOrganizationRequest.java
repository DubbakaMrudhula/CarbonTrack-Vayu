package com.sustainability.organization.dto;

public record JoinOrganizationRequest(
    String inviteCode,
    String displayName,
    Boolean consentAccepted
) {}
