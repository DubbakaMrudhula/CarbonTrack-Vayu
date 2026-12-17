package com.sustainability.organization.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;

public final class OrgPortalDtos {

    private OrgPortalDtos() {}

    public record OrgPortalSummaryResponse(
        Long orgId,
        String orgName,
        String contactEmail,
        String memberInviteCode,
        String managerInviteCode,
        long memberCount,
        long sharingMemberCount,
        int minSharingRequired,
        Instant createdAt,
        String verificationStatus,
        String verificationDocName,
        String verificationReviewNote,
        Instant verificationSubmittedAt,
        Instant verificationReviewedAt
    ) {
        public OrgPortalSummaryResponse(
            Long orgId,
            String orgName,
            String contactEmail,
            String memberInviteCode,
            String managerInviteCode,
            long memberCount,
            long sharingMemberCount,
            int minSharingRequired,
            Instant createdAt
        ) {
            this(
                orgId, orgName, contactEmail, memberInviteCode, managerInviteCode,
                memberCount, sharingMemberCount, minSharingRequired, createdAt,
                "UNSUBMITTED", null, null, null, null
            );
        }
    }

    public record UpdateOrgPortalProfileRequest(
        @Size(min = 2, max = 80, message = "Organization name must be between 2 and 80 characters")
        String orgName,
        @Email(message = "Invalid contact email format")
        String contactEmail
    ) {}

    public record SendOrgInviteEmailRequest(
        @NotBlank(message = "Recipient email is required")
        @Email(message = "Invalid recipient email format")
        String recipientEmail,
        @Size(max = 500, message = "Message cannot exceed 500 characters")
        String message
    ) {}

    public record SendOrgInviteEmailResponse(
        boolean sent,
        String emailStatus,
        String recipientEmail,
        String inviteCode,
        String detailMessage
    ) {}

    public record VerificationDocumentItem(
        @NotBlank(message = "Document name is required")
        @Size(max = 255, message = "Document name cannot exceed 255 characters")
        String documentName,

        @Size(max = 100, message = "Document type cannot exceed 100 characters")
        String documentType,

        @NotBlank(message = "Verification document file is required")
        String documentDataUrl
    ) {}

    public record SubmitOrgVerificationRequest(
        @Size(max = 255, message = "Document name cannot exceed 255 characters")
        String documentName,

        @Size(max = 100, message = "Document type cannot exceed 100 characters")
        String documentType,

        String documentDataUrl,

        @Valid
        @Size(max = 10, message = "You can upload up to 10 verification documents at once")
        List<VerificationDocumentItem> documents,

        @Size(max = 1000, message = "Notes cannot exceed 1000 characters")
        String notes
    ) {
        public SubmitOrgVerificationRequest(
            String documentName,
            String documentType,
            String documentDataUrl,
            String notes
        ) {
            this(documentName, documentType, documentDataUrl, null, notes);
        }
    }

    public record OrgVerificationDocSummary(
        Long id,
        String documentName,
        String documentType,
        Instant uploadedAt
    ) {}

    public record OrgVerificationResponse(
        Long orgId,
        String orgName,
        String verificationStatus,
        String documentName,
        String documentType,
        String notes,
        String reviewNote,
        Instant submittedAt,
        Instant reviewedAt,
        List<OrgVerificationDocSummary> documents
    ) {}
}
