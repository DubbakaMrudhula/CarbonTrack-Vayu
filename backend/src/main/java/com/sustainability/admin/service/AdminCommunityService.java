package com.sustainability.admin.service;

import com.sustainability.admin.dto.AdminCommunityProfileDto;
import com.sustainability.admin.dto.HideCommunityProfileRequest;
import com.sustainability.admin.dto.ResetUsernameResponse;
import com.sustainability.analytics.listener.AnalyticsCacheEvictionListener;
import com.sustainability.community.entity.CommunityProfile;
import com.sustainability.community.repository.CommunityProfileRepository;
import com.sustainability.exception.ApiError;
import com.sustainability.exception.FieldValidationException;
import com.sustainability.exception.ResourceNotFoundException;
import com.sustainability.notification.entity.NotificationType;
import com.sustainability.notification.service.NotificationService;
import com.sustainability.organization.service.CodeGenerator;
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

import java.util.List;
import java.util.Locale;

@Service
public class AdminCommunityService {

    private final CommunityProfileRepository profileRepository;
    private final UserRepository userRepository;
    private final AdminAuditService auditService;
    private final NotificationService notificationService;
    private final AnalyticsCacheEvictionListener cacheEvictionListener;
    private final CodeGenerator codeGenerator;

    public AdminCommunityService(
        CommunityProfileRepository profileRepository,
        UserRepository userRepository,
        AdminAuditService auditService,
        NotificationService notificationService,
        AnalyticsCacheEvictionListener cacheEvictionListener,
        CodeGenerator codeGenerator
    ) {
        this.profileRepository = profileRepository;
        this.userRepository = userRepository;
        this.auditService = auditService;
        this.notificationService = notificationService;
        this.cacheEvictionListener = cacheEvictionListener;
        this.codeGenerator = codeGenerator;
    }

    private User getAuthenticatedAdmin() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || auth.getName() == null) {
            throw new BadCredentialsException("No authenticated user in security context");
        }
        return userRepository.findByEmail(auth.getName().toLowerCase().trim())
            .orElseThrow(() -> new ResourceNotFoundException("Authenticated admin not found"));
    }

    @Transactional(readOnly = true)
    public Page<AdminCommunityProfileDto> listProfiles(
        String search,
        Boolean optedIn,
        Boolean hidden,
        Pageable pageable
    ) {
        boolean hasSearch = StringUtils.hasText(search);
        String searchPattern = hasSearch ? "%" + search.trim().toLowerCase(Locale.ROOT) + "%" : "";
        return profileRepository.findAdminProfiles(
            hasSearch,
            searchPattern,
            optedIn != null,
            Boolean.TRUE.equals(optedIn),
            hidden != null,
            Boolean.TRUE.equals(hidden),
            pageable
        ).map(this::toDto);
    }

    @Transactional
    public AdminCommunityProfileDto setHidden(Long userId, HideCommunityProfileRequest request) {
        User admin = getAuthenticatedAdmin();
        CommunityProfile profile = profileRepository.findByUserId(userId)
            .orElseThrow(() -> new ResourceNotFoundException("Community profile not found for user: " + userId));

        boolean hide = Boolean.TRUE.equals(request.hidden());
        String reason = request.reason() != null ? request.reason().trim() : "";

        if (hide) {
            if (reason.isEmpty() || reason.length() > 200) {
                throw new FieldValidationException(
                    "Reason is required when hiding a profile (1 to 200 characters).",
                    List.of(new ApiError.FieldErrorItem("reason", "Reason must be 1 to 200 characters."))
                );
            }
            profile.setHiddenByAdmin(true);
            profile.setHiddenReason(reason);
        } else {
            profile.setHiddenByAdmin(false);
            profile.setHiddenReason(null);
        }

        CommunityProfile saved = profileRepository.save(profile);
        cacheEvictionListener.evictCommunityAndLeaderboardCaches();

        String action = hide ? AdminAuditService.ACTION_COMMUNITY_HIDDEN : AdminAuditService.ACTION_COMMUNITY_UNHIDDEN;
        String details = hide
            ? "Hid community profile for userId=" + userId + ". Reason: " + reason
            : "Unhid community profile for userId=" + userId;
        auditService.recordAction(admin, action, "COMMUNITY_PROFILE", userId, details);

        String noticeTitle = hide ? "Community profile hidden" : "Community profile restored";
        String noticeBody = hide
            ? "Your community profile was hidden by an administrator. Reason: " + reason
            : "Your community profile visibility was restored by an administrator.";
        notificationService.createNotification(
            profile.getUser(),
            NotificationType.COMMUNITY_NOTICE,
            noticeTitle,
            noticeBody,
            null,
            null
        );

        return toDto(saved);
    }

    @Transactional
    public ResetUsernameResponse resetUsername(Long userId) {
        User admin = getAuthenticatedAdmin();
        CommunityProfile profile = profileRepository.findByUserId(userId)
            .orElseThrow(() -> new ResourceNotFoundException("Community profile not found for user: " + userId));

        String generated = generateUniqueResetUsername();
        profile.setUsername(generated);
        profile.setUsernameChangedAt(null);
        profileRepository.save(profile);

        cacheEvictionListener.evictCommunityAndLeaderboardCaches();
        auditService.recordAction(
            admin,
            AdminAuditService.ACTION_USERNAME_RESET,
            "COMMUNITY_PROFILE",
            userId,
            "Reset community username for userId=" + userId + " to " + generated
        );

        notificationService.createNotification(
            profile.getUser(),
            NotificationType.COMMUNITY_NOTICE,
            "Community username reset",
            "Your community username was reset. You may set a new username immediately in Settings.",
            null,
            null
        );

        return new ResetUsernameResponse(userId, generated);
    }

    private String generateUniqueResetUsername() {
        for (int i = 0; i < 25; i++) {
            String candidate = "user-" + codeGenerator.randomResetUsernameSuffix(6);
            if (!profileRepository.existsByUsernameIgnoreCase(candidate)) {
                return candidate;
            }
        }
        throw new IllegalStateException("Unable to generate unique reset username");
    }

    private AdminCommunityProfileDto toDto(CommunityProfile p) {
        return new AdminCommunityProfileDto(
            p.getUser().getId(),
            p.getUsername(),
            p.isLeaderboardOptIn(),
            p.isHiddenByAdmin(),
            p.getHiddenReason(),
            p.getOptedInAt(),
            p.getCreatedAt()
        );
    }
}
