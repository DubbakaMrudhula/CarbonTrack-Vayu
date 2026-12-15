package com.sustainability.support.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.Instant;

public final class SupportDtos {

    private SupportDtos() {}

    public record CreateSupportTicketRequest(
        @NotBlank(message = "Subject is required")
        @Size(min = 3, max = 150, message = "Subject must be between 3 and 150 characters")
        String subject,

        @NotBlank(message = "Category is required")
        String category,

        String priority,

        @NotBlank(message = "Message is required")
        @Size(min = 10, max = 3000, message = "Message must be between 10 and 3000 characters")
        String message
    ) {}

    public record ReplySupportTicketRequest(
        @NotBlank(message = "Status is required")
        String status,

        @Size(max = 3000, message = "Reply cannot exceed 3000 characters")
        String adminReply
    ) {}

    public record OrgReplySupportTicketRequest(
        @NotBlank(message = "Status is required")
        String status,

        @Size(max = 3000, message = "Reply cannot exceed 3000 characters")
        String orgReply
    ) {}

    public record EscalateSupportTicketRequest(
        @Size(max = 1000, message = "Escalation reason cannot exceed 1000 characters")
        String reason
    ) {}

    public record SupportTicketResponse(
        Long id,
        String ticketCode,
        String creatorRole,
        String creatorName,
        String contactEmail,
        String subject,
        String category,
        String priority,
        String message,
        String status,
        String adminReply,
        String repliedByName,
        Instant repliedAt,
        String emailStatus,
        Instant createdAt,
        Instant updatedAt,
        Long organizationId,
        String organizationName,
        String targetLevel,
        String orgReply,
        String orgRepliedByName,
        Instant orgRepliedAt,
        boolean escalatedToAdmin,
        Instant escalatedAt,
        String escalationReason
    ) {
        public SupportTicketResponse(
            Long id,
            String ticketCode,
            String creatorRole,
            String creatorName,
            String contactEmail,
            String subject,
            String category,
            String priority,
            String message,
            String status,
            String adminReply,
            String repliedByName,
            Instant repliedAt,
            String emailStatus,
            Instant createdAt,
            Instant updatedAt
        ) {
            this(
                id, ticketCode, creatorRole, creatorName, contactEmail,
                subject, category, priority, message, status,
                adminReply, repliedByName, repliedAt, emailStatus, createdAt, updatedAt,
                null, null, "ADMIN", null, null, null, false, null, null
            );
        }
    }
}
