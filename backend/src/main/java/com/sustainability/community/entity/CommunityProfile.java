package com.sustainability.community.entity;

import com.sustainability.user.entity.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EntityListeners;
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
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.time.Instant;

@Entity
@Table(name = "community_profiles")
@EntityListeners(AuditingEntityListener.class)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CommunityProfile {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false, unique = true)
    private User user;

    @Column(length = 20)
    private String username;

    @Column(name = "leaderboard_opt_in", nullable = false)
    @Builder.Default
    private boolean leaderboardOptIn = false;

    @Column(name = "show_badges", nullable = false)
    @Builder.Default
    private boolean showBadges = true;

    @Column(name = "show_habits", nullable = false)
    @Builder.Default
    private boolean showHabits = false;

    @Column(name = "hidden_by_admin", nullable = false)
    @Builder.Default
    private boolean hiddenByAdmin = false;

    @Column(name = "hidden_reason", length = 200)
    private String hiddenReason;

    @Column(name = "username_changed_at")
    private Instant usernameChangedAt;

    @Column(name = "opted_in_at")
    private Instant optedInAt;

    @CreatedDate
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @LastModifiedDate
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
