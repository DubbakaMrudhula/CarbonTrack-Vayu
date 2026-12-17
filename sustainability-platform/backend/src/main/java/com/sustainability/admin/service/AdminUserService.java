package com.sustainability.admin.service;

import com.sustainability.activity.repository.ActivityLogRepository;
import com.sustainability.admin.dto.AdminUserResponse;
import com.sustainability.admin.dto.UpdateUserStatusRequest;
import com.sustainability.exception.ConflictException;
import com.sustainability.exception.ResourceNotFoundException;
import com.sustainability.organization.entity.Organization;
import com.sustainability.organization.entity.OrganizationMember;
import com.sustainability.organization.repository.OrganizationMemberRepository;
import com.sustainability.organization.repository.OrganizationRepository;
import com.sustainability.user.entity.Role;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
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
    private final ObjectProvider<OrganizationRepository> organizationRepositoryProvider;
    private final ObjectProvider<OrganizationMemberRepository> organizationMemberRepositoryProvider;

    public AdminUserService(
        UserRepository userRepository,
        ActivityLogRepository activityLogRepository,
        AdminAuditService adminAuditService
    ) {
        this(userRepository, activityLogRepository, adminAuditService, null, null);
    }

    @Autowired
    public AdminUserService(
        UserRepository userRepository,
        ActivityLogRepository activityLogRepository,
        AdminAuditService adminAuditService,
        ObjectProvider<OrganizationRepository> organizationRepositoryProvider,
        ObjectProvider<OrganizationMemberRepository> organizationMemberRepositoryProvider
    ) {
        this.userRepository = userRepository;
        this.activityLogRepository = activityLogRepository;
        this.adminAuditService = adminAuditService;
        this.organizationRepositoryProvider = organizationRepositoryProvider;
        this.organizationMemberRepositoryProvider = organizationMemberRepositoryProvider;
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

        Page<AdminUserResponse> page = userRepository.findAdminUsers(hasSearch, searchPattern, hasEnabled, enabledValue, pageable);
        page.getContent().forEach(this::enrichOrganizationRole);
        return page;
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
        AdminUserResponse dto = AdminUserResponse.builder()
            .id(saved.getId())
            .name(saved.getName())
            .email(saved.getEmail())
            .role(saved.getRole())
            .enabled(saved.isEnabled())
            .createdAt(saved.getCreatedAt())
            .activityCount(activityCount)
            .build();
        enrichOrganizationRole(dto);
        return dto;
    }

    private void enrichOrganizationRole(AdminUserResponse dto) {
        if (dto == null || dto.getId() == null) return;
        if (dto.getRole() == Role.ORGANIZATION) {
            dto.setOrganizationRole("ORG_ACCOUNT");
            OrganizationRepository orgRepo = organizationRepositoryProvider != null
                ? organizationRepositoryProvider.getIfAvailable()
                : null;
            if (orgRepo != null) {
                orgRepo.findByOwnerUserId(dto.getId())
                    .map(Organization::getName)
                    .ifPresent(dto::setOrganizationName);
            }
            return;
        }
        if (dto.getRole() == Role.USER) {
            OrganizationMemberRepository memberRepo = organizationMemberRepositoryProvider != null
                ? organizationMemberRepositoryProvider.getIfAvailable()
                : null;
            if (memberRepo != null) {
                memberRepo.findByUserIdWithOrganization(dto.getId()).ifPresent((OrganizationMember m) -> {
                    dto.setOrganizationRole(m.getRole() != null ? m.getRole().name() : "MEMBER");
                    if (m.getOrganization() != null) {
                        dto.setOrganizationName(m.getOrganization().getName());
                    }
                });
            }
        }
    }
}

