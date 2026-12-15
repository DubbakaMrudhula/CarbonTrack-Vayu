package com.sustainability.goal.entity;

import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.user.entity.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EntityListeners;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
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

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "goals")
@EntityListeners(AuditingEntityListener.class)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Goal {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(nullable = false, length = 200)
    @Builder.Default
    private String title = "Carbon Reduction Goal";

    @Enumerated(EnumType.STRING)
    @Column(length = 50)
    private ActivityCategory category;

    @Column(name = "target_reduction_pct", precision = 5, scale = 2)
    @Builder.Default
    private BigDecimal targetReductionPct = new BigDecimal("10.00");

    @Column(name = "baseline_daily_kg", precision = 12, scale = 4)
    private BigDecimal baselineDailyKg;

    @Enumerated(EnumType.STRING)
    @Column(name = "baseline_source", nullable = false, length = 10)
    @Builder.Default
    private BaselineSource baselineSource = BaselineSource.HISTORY;

    @Column(name = "target_daily_kg", precision = 12, scale = 4)
    private BigDecimal targetDailyKg;

    @Column(name = "period_days")
    private Integer periodDays;

    @Column(name = "target_emission_kg_co2e", precision = 14, scale = 4)
    private BigDecimal targetEmissionKgCo2e;

    @Column(name = "start_date", nullable = false)
    private LocalDate startDate;

    @Column(name = "end_date", nullable = false)
    private LocalDate endDate;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 50)
    @Builder.Default
    private GoalStatus status = GoalStatus.ACTIVE;

    @Column(name = "completed_at")
    private Instant completedAt;

    @Column(name = "final_total_kg", precision = 14, scale = 4)
    private BigDecimal finalTotalKg;

    @CreatedDate
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @LastModifiedDate
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
