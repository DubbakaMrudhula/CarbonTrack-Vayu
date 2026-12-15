package com.sustainability.admin.service;

import com.sustainability.admin.dto.AdminAuditLogResponse;
import com.sustainability.admin.entity.AdminAuditLog;
import com.sustainability.admin.repository.AdminAuditLogRepository;
import com.sustainability.user.entity.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.Set;

@Service
public class AdminAuditService {

    public static final String ACTION_USER_ENABLED = "USER_ENABLED";
    public static final String ACTION_USER_DISABLED = "USER_DISABLED";
    public static final String ACTION_FACTOR_CREATED = "FACTOR_CREATED";
    public static final String ACTION_FACTOR_UPDATED = "FACTOR_UPDATED";
    public static final String ACTION_COMMUNITY_HIDDEN = "COMMUNITY_HIDDEN";
    public static final String ACTION_COMMUNITY_UNHIDDEN = "COMMUNITY_UNHIDDEN";
    public static final String ACTION_USERNAME_RESET = "USERNAME_RESET";
    public static final String ACTION_ORG_CREATED = "ORG_CREATED";
    public static final String ACTION_ORG_DELETED = "ORG_DELETED";
    public static final String ACTION_ORG_CODE_REGENERATED = "ORG_CODE_REGENERATED";
    public static final String ACTION_SUPPORT_UPDATED = "SUPPORT_UPDATED";

    private static final Set<String> VALID_ACTIONS = Set.of(
        ACTION_USER_ENABLED,
        ACTION_USER_DISABLED,
        ACTION_FACTOR_CREATED,
        ACTION_FACTOR_UPDATED,
        ACTION_COMMUNITY_HIDDEN,
        ACTION_COMMUNITY_UNHIDDEN,
        ACTION_USERNAME_RESET,
        ACTION_ORG_CREATED,
        ACTION_ORG_DELETED,
        ACTION_ORG_CODE_REGENERATED,
        ACTION_SUPPORT_UPDATED
    );

    private final AdminAuditLogRepository adminAuditLogRepository;

    public AdminAuditService(AdminAuditLogRepository adminAuditLogRepository) {
        this.adminAuditLogRepository = adminAuditLogRepository;
    }

    @Transactional
    public void recordAction(User admin, String action, String targetType, Long targetId, String details) {
        AdminAuditLog entry = AdminAuditLog.builder()
            .adminUserId(admin.getId())
            .adminEmail(admin.getEmail())
            .action(action)
            .targetType(targetType)
            .targetId(targetId)
            .details(details)
            .build();
        adminAuditLogRepository.save(entry);
    }

    @Transactional(readOnly = true)
    public Page<AdminAuditLogResponse> listAuditLogs(String action, Pageable pageable) {
        boolean hasAction = StringUtils.hasText(action);
        String normalizedAction = "";
        if (hasAction) {
            normalizedAction = action.trim().toUpperCase();
            if (!VALID_ACTIONS.contains(normalizedAction)) {
                throw new IllegalArgumentException("Invalid audit action filter: " + action);
            }
        }

        return adminAuditLogRepository.findFilteredAuditLogs(hasAction, normalizedAction, pageable)
            .map(this::toResponse);
    }

    private AdminAuditLogResponse toResponse(AdminAuditLog entry) {
        return AdminAuditLogResponse.builder()
            .id(entry.getId())
            .adminUserId(entry.getAdminUserId())
            .adminEmail(entry.getAdminEmail())
            .action(entry.getAction())
            .targetType(entry.getTargetType())
            .targetId(entry.getTargetId())
            .details(entry.getDetails())
            .createdAt(entry.getCreatedAt())
            .build();
    }
}

