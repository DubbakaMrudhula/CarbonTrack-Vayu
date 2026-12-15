package com.sustainability.support.entity;

import com.sustainability.organization.entity.Organization;
import com.sustainability.user.entity.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EntityListeners;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.time.Instant;

@Entity
@Table(name = "support_tickets")
@EntityListeners(AuditingEntityListener.class)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SupportTicket {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "ticket_code", nullable = false, unique = true, length = 20)
    private String ticketCode;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by_user_id", nullable = false)
    private User createdByUser;

    @Column(name = "creator_role", nullable = false, length = 32)
    private String creatorRole;

    @Column(name = "contact_email", nullable = false, length = 255)
    private String contactEmail;

    @Column(nullable = false, length = 150)
    private String subject;

    @Column(nullable = false, length = 40)
    private String category;

    @Column(nullable = false, length = 20)
    @Builder.Default
    private String priority = "MEDIUM";

    @Column(nullable = false, columnDefinition = "TEXT")
    private String message;

    @Column(nullable = false, length = 30)
    @Builder.Default
    private String status = "OPEN";

    @Column(name = "admin_reply", columnDefinition = "TEXT")
    private String adminReply;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "replied_by_user_id")
    private User repliedByUser;

    @Column(name = "replied_at")
    private Instant repliedAt;

    @Column(name = "email_status", nullable = false, length = 30)
    @Builder.Default
    private String emailStatus = "NOT_CONFIGURED";

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "organization_id")
    private Organization organization;

    @Column(name = "target_level", nullable = false, length = 20)
    @Builder.Default
    private String targetLevel = "ADMIN";

    @Column(name = "org_reply", columnDefinition = "TEXT")
    private String orgReply;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "org_replied_by_user_id")
    private User orgRepliedByUser;

    @Column(name = "org_replied_at")
    private Instant orgRepliedAt;

    @Column(name = "escalated_to_admin", nullable = false)
    @Builder.Default
    private boolean escalatedToAdmin = false;

    @Column(name = "escalated_at")
    private Instant escalatedAt;

    @Column(name = "escalation_reason", columnDefinition = "TEXT")
    private String escalationReason;

    @CreatedDate
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @LastModifiedDate
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
