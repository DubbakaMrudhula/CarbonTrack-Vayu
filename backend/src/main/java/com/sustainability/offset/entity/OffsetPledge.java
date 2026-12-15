package com.sustainability.offset.entity;

import com.sustainability.user.entity.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

@Entity
@Table(name = "offset_pledges")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class OffsetPledge {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "milestone_code", nullable = false, length = 60)
    private String milestoneCode;

    @Column(nullable = false, length = 140)
    private String title;

    @Column(name = "trees_planted", nullable = false)
    private int treesPlanted;

    @Column(name = "co2e_saved_kg", nullable = false)
    private double co2eSavedKg;

    @Column(name = "certificate_code", nullable = false, unique = true, length = 40)
    private String certificateCode;

    @Column(name = "claimed_at", nullable = false, updatable = false)
    private Instant claimedAt;

    @PrePersist
    void onCreate() {
        if (claimedAt == null) {
            claimedAt = Instant.now();
        }
    }
}
