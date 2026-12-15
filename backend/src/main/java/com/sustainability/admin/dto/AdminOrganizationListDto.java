package com.sustainability.admin.dto;

import java.time.Instant;

public record AdminOrganizationListDto(
    Long id,
    String name,
    long memberCount,
    Instant createdAt,
    String verificationStatus,
    String verificationDocName,
    String verificationReviewNote,
    Instant verificationSubmittedAt,
    Instant verificationReviewedAt,
    boolean hasDocument
) {
    public AdminOrganizationListDto(
        Long id,
        String name,
        long memberCount,
        Instant createdAt
    ) {
        this(id, name, memberCount, createdAt, "UNSUBMITTED", null, null, null, null, false);
    }
}
