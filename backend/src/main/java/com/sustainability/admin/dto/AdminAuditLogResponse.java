package com.sustainability.admin.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AdminAuditLogResponse {

    private Long id;
    private Long adminUserId;
    private String adminEmail;
    private String action;
    private String targetType;
    private Long targetId;
    private String details;
    private Instant createdAt;
}

