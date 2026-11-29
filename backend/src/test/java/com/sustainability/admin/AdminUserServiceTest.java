package com.sustainability.admin;

import com.sustainability.activity.repository.ActivityLogRepository;
import com.sustainability.admin.dto.AdminUserResponse;
import com.sustainability.admin.dto.UpdateUserStatusRequest;
import com.sustainability.admin.service.AdminAuditService;
import com.sustainability.admin.service.AdminUserService;
import com.sustainability.exception.ConflictException;
import com.sustainability.user.entity.Role;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.time.Instant;
import java.util.Collections;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
public class AdminUserServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private ActivityLogRepository activityLogRepository;

    @Mock
    private AdminAuditService adminAuditService;

    @InjectMocks
    private AdminUserService adminUserService;

    private User currentAdmin;
    private User regularUser;
    private User anotherAdmin;

    @BeforeEach
    void setUp() {
        currentAdmin = User.builder()
            .id(1L)
            .name("Primary Admin")
            .email("admin@vayu.test")
            .role(Role.ADMIN)
            .enabled(true)
            .createdAt(Instant.now())
            .build();

        regularUser = User.builder()
            .id(2L)
            .name("Asha Sharma")
            .email("asha@vayu.test")
            .role(Role.USER)
            .enabled(true)
            .createdAt(Instant.now())
            .build();

        anotherAdmin = User.builder()
            .id(3L)
            .name("Second Admin")
            .email("admin2@vayu.test")
            .role(Role.ADMIN)
            .enabled(true)
            .createdAt(Instant.now())
            .build();

        SecurityContextHolder.getContext().setAuthentication(
            new UsernamePasswordAuthenticationToken("admin@vayu.test", null, Collections.emptyList())
        );
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("Admin cannot disable own account (409 Conflict)")
    void cannotDisableSelf() {
        when(userRepository.findByEmail("admin@vayu.test")).thenReturn(Optional.of(currentAdmin));
        when(userRepository.findById(1L)).thenReturn(Optional.of(currentAdmin));

        assertThatThrownBy(() -> adminUserService.updateUserStatus(1L, new UpdateUserStatusRequest(false)))
            .isInstanceOf(ConflictException.class)
            .hasMessageContaining("own account");

        verify(userRepository, never()).save(any());
        verify(adminAuditService, never()).recordAction(any(), any(), any(), any(), any());
    }

    @Test
    @DisplayName("Admin cannot disable another ADMIN account (409 Conflict)")
    void cannotDisableAnotherAdmin() {
        when(userRepository.findByEmail("admin@vayu.test")).thenReturn(Optional.of(currentAdmin));
        when(userRepository.findById(3L)).thenReturn(Optional.of(anotherAdmin));

        assertThatThrownBy(() -> adminUserService.updateUserStatus(3L, new UpdateUserStatusRequest(false)))
            .isInstanceOf(ConflictException.class)
            .hasMessageContaining("another administrator");

        verify(userRepository, never()).save(any());
        verify(adminAuditService, never()).recordAction(any(), any(), any(), any(), any());
    }

    @Test
    @DisplayName("Admin can disable and re-enable a USER and audit rows are recorded")
    void disableAndEnableUserRecordsAudit() {
        when(userRepository.findByEmail("admin@vayu.test")).thenReturn(Optional.of(currentAdmin));
        when(userRepository.findById(2L)).thenReturn(Optional.of(regularUser));
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));
        when(activityLogRepository.countByUserId(2L)).thenReturn(4L);

        AdminUserResponse disabled = adminUserService.updateUserStatus(2L, new UpdateUserStatusRequest(false));
        assertThat(disabled.isEnabled()).isFalse();
        assertThat(disabled.getActivityCount()).isEqualTo(4L);
        verify(adminAuditService).recordAction(
            eq(currentAdmin),
            eq(AdminAuditService.ACTION_USER_DISABLED),
            eq("USER"),
            eq(2L),
            contains("disabled")
        );

        AdminUserResponse enabled = adminUserService.updateUserStatus(2L, new UpdateUserStatusRequest(true));
        assertThat(enabled.isEnabled()).isTrue();
        verify(adminAuditService).recordAction(
            eq(currentAdmin),
            eq(AdminAuditService.ACTION_USER_ENABLED),
            eq("USER"),
            eq(2L),
            contains("enabled")
        );
    }
}

