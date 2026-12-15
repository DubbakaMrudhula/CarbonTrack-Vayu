package com.sustainability.admin.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;

public final class AdminOrgVerificationDtos {

    private AdminOrgVerificationDtos() {}

    public record AdminVerificationFileDto(
        Long id,
        String documentName,
        String documentType,
        String documentDataUrl,
        Instant uploadedAt
    ) {}

    public record AdminOrgVerificationDocResponse(
        Long orgId,
        String orgName,
        String contactEmail,
        String verificationStatus,
        String documentName,
        String documentType,
        String documentDataUrl,
        String notes,
        String reviewNote,
        Instant submittedAt,
        Instant reviewedAt,
        List<AdminVerificationFileDto> documents
    ) {}

    public record ReviewOrgVerificationRequest(
        @NotBlank(message = "Verification status is required")
        String status,

        @Size(max = 1000, message = "Review note cannot exceed 1000 characters")
        String reviewNote
    ) {}
}
