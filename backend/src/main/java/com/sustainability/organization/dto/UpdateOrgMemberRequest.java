package com.sustainability.organization.dto;

public record UpdateOrgMemberRequest(
    String displayName,
    Boolean shareWithOrg
) {}
