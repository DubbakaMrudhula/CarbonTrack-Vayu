package com.sustainability.organization.entity;

import com.sustainability.user.entity.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

@Entity
@Table(name = "organizations")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Organization {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 80)
    private String name;

    @Column(name = "member_invite_code", nullable = false, unique = true, length = 10)
    private String memberInviteCode;

    @Column(name = "manager_invite_code", nullable = false, unique = true, length = 10)
    private String managerInviteCode;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "owner_user_id", unique = true)
    private User ownerUser;

    @Column(name = "contact_email", length = 255)
    private String contactEmail;

    @Column(name = "verification_status", nullable = false, length = 30)
    @Builder.Default
    private String verificationStatus = "UNSUBMITTED";

    @Column(name = "verification_doc_name", length = 255)
    private String verificationDocName;

    @Column(name = "verification_doc_type", length = 100)
    private String verificationDocType;

    @Column(name = "verification_doc_data", columnDefinition = "TEXT")
    private String verificationDocData;

    @Column(name = "verification_notes", columnDefinition = "TEXT")
    private String verificationNotes;

    @Column(name = "verification_submitted_at")
    private Instant verificationSubmittedAt;

    @Column(name = "verification_reviewed_at")
    private Instant verificationReviewedAt;

    @Column(name = "verification_review_note", columnDefinition = "TEXT")
    private String verificationReviewNote;

    @jakarta.persistence.ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "verification_reviewed_by_user_id")
    private User verificationReviewedByUser;

    @Column(name = "created_at", nullable = false, updatable = false)
    @Builder.Default
    private Instant createdAt = Instant.now();
}
