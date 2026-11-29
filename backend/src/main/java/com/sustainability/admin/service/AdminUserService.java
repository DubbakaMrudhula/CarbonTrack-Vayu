package com.sustainability.admin.service;

import com.sustainability.activity.repository.ActivityLogRepository;
import com.sustainability.admin.dto.AdminUserResponse;
import com.sustainability.admin.dto.UpdateUserStatusRequest;
import com.sustainability.exception.ConflictException;
import com.sustainability.exception.ResourceNotFoundException;
import com.sustainability.user.entity.Role;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

@Service
public class AdminUserService {

    private final UserRepository userRepository;
    private final ActivityLogRepository activityLogRepository;
    private final AdminAuditService adminAuditService;

    public AdminUserService(
        UserRepository userRepository,
        ActivityLogRepository activityLogRepository,
        AdminAuditService adminAuditService
    ) {
        this.userRepository = userRepository;
        this.activityLogRepository = activityLogRepository;
        this.adminAuditService = adminAuditService;
    }

    private User getCurrentAdmin() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || auth.getName() == null) {
            throw new BadCredentialsException("No authenticated user in security context");
        }
        String email = auth.getName().toLowerCase().trim();
        return userRepository.findByEmail(email)
            .orElseThrow(() -> new ResourceNotFoundException("Authenticated administrator not found: " + email));
    }

    @Transactional(readOnly = true)
    public Page<AdminUserResponse> listUsers(String search, Boolean enabled, Pageable pageable) {
        boolean hasSearch = StringUtils.hasText(search);
        String searchPattern = hasSearch ? "%" + search.trim().toLowerCase() + "%" : "";
        boolean hasEnabled = enabled != null;
        boolean enabledValue = hasEnabled && enabled;

        return userRepository.findAdminUsers(hasSearch, searchPattern, hasEnabled, enabledValue, pageable);
    }

    @Transactional
    public AdminUserResponse updateUserStatus(Long userId, UpdateUserStatusRequest request) {
        User currentAdmin = getCurrentAdmin();
        User targetUser = userRepository.findById(userId)
            .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));

        if (targetUser.getId().equals(currentAdmin.getId())) {
            throw new ConflictException("Administrators cannot change their own account status");
        }

        if (targetUser.getRole() == Role.ADMIN) {
            throw new ConflictException("Administrators cannot disable or modify another administrator account");
        }

        boolean newEnabled = request.getEnabled();
        boolean previousEnabled = targetUser.isEnabled();
        targetUser.setEnabled(newEnabled);
        User saved = userRepository.save(targetUser);

        String action = newEnabled ? AdminAuditService.ACTION_USER_ENABLED : AdminAuditService.ACTION_USER_DISABLED;
        String details = String.format(
            "User %s status changed from %s to %s",
            saved.getEmail(),
            previousEnabled ? "enabled" : "disabled",
            newEnabled ? "enabled" : "disabled"
        );
        adminAuditService.recordAction(currentAdmin, action, "USER", saved.getId(), details);

        long activityCount = activityLogRepository.countByUserId(saved.getId());
        return AdminUserResponse.builder()
            .id(saved.getId())
            .name(saved.getName())
            .email(saved.getEmail())
            .role(saved.getRole())
            .enabled(saved.isEnabled())
            .createdAt(saved.getCreatedAt())
            .activityCount(activityCount)
            .build();
    }
}

