package com.sustainability.challenge.entity;

import com.sustainability.emission.entity.ActivityCategory;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.Map;

@Entity
@Table(name = "challenge_templates")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ChallengeTemplate {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 100)
    private String code;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String description;

    @Enumerated(EnumType.STRING)
    @Column(length = 50)
    private ActivityCategory category;

    @Column(name = "target_days", nullable = false)
    @Builder.Default
    private Integer targetDays = 5;

    @Column(name = "rule_type", nullable = false, length = 40)
    @Builder.Default
    private String ruleType = "LOG_DAYS";

    @Column(nullable = false)
    @Builder.Default
    private Integer target = 5;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "rule_params", nullable = false, columnDefinition = "jsonb")
    @Builder.Default
    private Map<String, Object> ruleParams = Map.of();

    public int effectiveTarget() {
        return target != null ? target : (targetDays != null ? targetDays : 5);
    }

    @Column(name = "sort_order", nullable = false)
    @Builder.Default
    private Integer sortOrder = 0;

    @Column(nullable = false)
    @Builder.Default
    private Boolean active = true;

    @Column(name = "created_at", nullable = false, updatable = false)
    @Builder.Default
    private Instant createdAt = Instant.now();
}
