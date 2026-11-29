package com.sustainability.admin.dto;

public record HideCommunityProfileRequest(
    Boolean hidden,
    String reason
) {}
