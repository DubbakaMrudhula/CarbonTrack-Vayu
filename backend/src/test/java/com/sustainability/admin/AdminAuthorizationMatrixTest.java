package com.sustainability.admin;

import com.sustainability.activity.controller.ActivityController;
import com.sustainability.activity.controller.DashboardController;
import com.sustainability.activity.dto.DashboardSummaryResponse;
import com.sustainability.activity.service.ActivityService;
import com.sustainability.activity.service.DashboardService;
import com.sustainability.admin.controller.AdminAuditController;
import com.sustainability.admin.controller.AdminEmissionFactorController;
import com.sustainability.admin.controller.AdminOverviewController;
import com.sustainability.admin.controller.AdminUserController;
import com.sustainability.admin.dto.AdminOverviewResponse;
import com.sustainability.admin.service.AdminAuditService;
import com.sustainability.admin.service.AdminEmissionFactorService;
import com.sustainability.admin.service.AdminOverviewService;
import com.sustainability.admin.service.AdminUserService;
import com.sustainability.auth.controller.AuthController;
import com.sustainability.auth.security.AuthEntryPoint;
import com.sustainability.auth.security.CustomAccessDeniedHandler;
import com.sustainability.auth.security.CustomUserDetails;
import com.sustainability.auth.security.CustomUserDetailsService;
import com.sustainability.auth.security.JwtAuthenticationFilter;
import com.sustainability.auth.security.JwtService;
import com.sustainability.auth.service.AuthService;
import com.sustainability.config.AppProperties;
import com.sustainability.config.CorsConfig;
import com.sustainability.config.SecurityConfig;
import com.sustainability.emission.controller.EmissionFactorController;
import com.sustainability.emission.service.EmissionFactorService;
import com.sustainability.exception.GlobalExceptionHandler;
import com.sustainability.user.controller.UserController;
import com.sustainability.user.dto.UserPreferencesResponse;
import com.sustainability.user.dto.UserProfileResponse;
import com.sustainability.user.entity.Role;
import com.sustainability.user.entity.User;
import com.sustainability.user.service.UserService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.security.authentication.DisabledException;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = {
    AdminOverviewController.class,
    AdminUserController.class,
    AdminEmissionFactorController.class,
    AdminAuditController.class,
    ActivityController.class,
    DashboardController.class,
    EmissionFactorController.class,
    UserController.class,
    AuthController.class
})
@Import({
    SecurityConfig.class,
    CorsConfig.class,
    AppProperties.class,
    JwtService.class,
    JwtAuthenticationFilter.class,
    AuthEntryPoint.class,
    CustomAccessDeniedHandler.class,
    GlobalExceptionHandler.class
})
@TestPropertySource(properties = {
    "app.cors.allowed-origins=http://localhost:5173",
    "app.jwt.secret=test_environment_secret_key_must_be_at_least_256_bits_long_for_vayu_test_suite_2026",
    "app.jwt.expiration-ms=3600000"
})
public class AdminAuthorizationMatrixTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @MockitoBean
    private CustomUserDetailsService customUserDetailsService;

    @MockitoBean
    private AdminOverviewService adminOverviewService;

    @MockitoBean
    private AdminUserService adminUserService;

    @MockitoBean
    private AdminEmissionFactorService adminEmissionFactorService;

    @MockitoBean
    private AdminAuditService adminAuditService;

    @MockitoBean
    private ActivityService activityService;

    @MockitoBean
    private DashboardService dashboardService;

    @MockitoBean
    private EmissionFactorService emissionFactorService;

    @MockitoBean
    private UserService userService;

    @MockitoBean
    private AuthService authService;

    private String adminToken;
    private String userToken;
    private String disabledUserToken;

    @BeforeEach
    void setUp() {
        User admin = User.builder()
            .id(1L)
            .name("Vayu Admin")
            .email("admin@vayu.test")
            .passwordHash("hashed")
            .role(Role.ADMIN)
            .enabled(true)
            .build();

        User regularUser = User.builder()
            .id(2L)
            .name("Asha Sharma")
            .email("asha@vayu.test")
            .passwordHash("hashed")
            .role(Role.USER)
            .enabled(true)
            .build();

        User disabledUser = User.builder()
            .id(3L)
            .name("Disabled User")
            .email("disabled@vayu.test")
            .passwordHash("hashed")
            .role(Role.USER)
            .enabled(false)
            .build();

        when(customUserDetailsService.loadUserByUsername("admin@vayu.test"))
            .thenReturn(new CustomUserDetails(admin));
        when(customUserDetailsService.loadUserByUsername("asha@vayu.test"))
            .thenReturn(new CustomUserDetails(regularUser));
        when(customUserDetailsService.loadUserByUsername("disabled@vayu.test"))
            .thenReturn(new CustomUserDetails(disabledUser));

        adminToken = jwtService.generateToken("admin@vayu.test", Role.ADMIN);
        userToken = jwtService.generateToken("asha@vayu.test", Role.USER);
        disabledUserToken = jwtService.generateToken("disabled@vayu.test", Role.USER);

        when(adminOverviewService.getOverview()).thenReturn(AdminOverviewResponse.builder()
            .totalUsers(1).activeUsers(1).disabledUsers(0)
            .totalActivities(0).totalKgCo2e(BigDecimal.ZERO)
            .categoryBreakdown(List.of())
            .activeFactors(6).inactiveFactors(16).unverifiedFactors(16)
            .build());
        when(adminUserService.listUsers(any(), any(), any())).thenReturn(Page.empty());
        when(adminEmissionFactorService.listFactors(any(), any(), any(), any(), any())).thenReturn(Page.empty());
        when(adminAuditService.listAuditLogs(any(), any())).thenReturn(Page.empty());
        when(activityService.listActivities(any(), any(), any(), any())).thenReturn(Page.empty());
        when(dashboardService.getSummary(any())).thenReturn(DashboardSummaryResponse.builder()
            .date(LocalDate.now()).totalEmissionKgCo2e(BigDecimal.ZERO)
            .totalActivityCount(0).recentActivities(List.of()).categoryTotals(List.of()).build());
        when(emissionFactorService.listActiveFactors(any())).thenReturn(List.of());
        when(userService.getProfile()).thenReturn(UserProfileResponse.builder()
            .id(1L).name("User").email("u@vayu.test").role(Role.USER).enabled(true).build());
        when(userService.updateProfile(any())).thenReturn(UserProfileResponse.builder()
            .id(1L).name("Updated").email("u@vayu.test").role(Role.USER).enabled(true).build());
        when(userService.getPreferences()).thenReturn(UserPreferencesResponse.builder().currency("INR").build());
    }

    @Test
    @DisplayName("Missing token returns 401 across admin and user endpoints")
    void missingTokenReturns401() throws Exception {
        mockMvc.perform(get("/api/admin/overview")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/admin/users")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/admin/emission-factors")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/admin/audit-log")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/activities")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/dashboard/summary")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/emission-factors")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/users/me")).andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Disabled user JWT token gets 401 immediately")
    void disabledUserTokenReturns401() throws Exception {
        mockMvc.perform(get("/api/activities")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + disabledUserToken))
            .andExpect(status().isUnauthorized())
            .andExpect(jsonPath("$.status").value(401));

        mockMvc.perform(get("/api/users/me")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + disabledUserToken))
            .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Disabled user login returns 403 with exact message")
    void disabledUserLoginReturns403() throws Exception {
        when(authService.login(any()))
            .thenThrow(new DisabledException("This account is disabled. Contact the administrator."));

        mockMvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"disabled@vayu.test\",\"password\":\"SecurePass123\"}"))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.status").value(403))
            .andExpect(jsonPath("$.message").value("This account is disabled. Contact the administrator."));
    }

    @Test
    @DisplayName("ADMIN gets 403 on all USER-only endpoints and 200 on ADMIN and shared account endpoints")
    void adminAuthorizationMatrix() throws Exception {
        mockMvc.perform(get("/api/activities").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.status").value(403));

        mockMvc.perform(get("/api/dashboard/summary").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.status").value(403));

        mockMvc.perform(get("/api/emission-factors").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.status").value(403));

        mockMvc.perform(get("/api/users/me/preferences").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.status").value(403));

        mockMvc.perform(put("/api/users/me/preferences")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
            .andExpect(status().isForbidden());

        mockMvc.perform(delete("/api/users/me")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"password\":\"StrongAdminPass123!\"}"))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.status").value(403));

        // Allowed for ADMIN
        mockMvc.perform(get("/api/admin/overview").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
            .andExpect(status().isOk());
        mockMvc.perform(get("/api/admin/users").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
            .andExpect(status().isOk());
        mockMvc.perform(get("/api/admin/emission-factors").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
            .andExpect(status().isOk());
        mockMvc.perform(get("/api/admin/audit-log").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
            .andExpect(status().isOk());
        mockMvc.perform(get("/api/users/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
            .andExpect(status().isOk());
        mockMvc.perform(put("/api/users/me")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"Updated Admin\"}"))
            .andExpect(status().isOk());
        mockMvc.perform(patch("/api/users/me/password")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"currentPassword\":\"OldPass123456\",\"newPassword\":\"NewPass123456\"}"))
            .andExpect(status().isNoContent());
    }

    @Test
    @DisplayName("USER gets 403 on all /api/admin endpoints and 200 on USER endpoints")
    void userAuthorizationMatrix() throws Exception {
        mockMvc.perform(get("/api/admin/overview").header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.status").value(403));

        mockMvc.perform(get("/api/admin/users").header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.status").value(403));

        mockMvc.perform(patch("/api/admin/users/2/status")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"enabled\":false}"))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.status").value(403));

        mockMvc.perform(get("/api/admin/emission-factors").header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.status").value(403));

        mockMvc.perform(get("/api/admin/emission-factors/1").header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken))
            .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/admin/emission-factors")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
            .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/admin/emission-factors/1")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
            .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/admin/audit-log").header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.status").value(403));

        // Allowed for USER
        mockMvc.perform(get("/api/activities").header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken))
            .andExpect(status().isOk());
        mockMvc.perform(get("/api/dashboard/summary").header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken))
            .andExpect(status().isOk());
        mockMvc.perform(get("/api/emission-factors").header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken))
            .andExpect(status().isOk());
        mockMvc.perform(get("/api/users/me/preferences").header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken))
            .andExpect(status().isOk());
        mockMvc.perform(get("/api/users/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken))
            .andExpect(status().isOk());
        mockMvc.perform(delete("/api/users/me")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"password\":\"SecurePass123\"}"))
            .andExpect(status().isNoContent());
    }

    @Test
    @DisplayName("Database role change from USER to ADMIN takes effect immediately on the next request")
    void databaseRolePromotionTakesEffectImmediately() throws Exception {
        User promotedUser = User.builder()
            .id(2L)
            .name("Asha Sharma")
            .email("asha@vayu.test")
            .passwordHash("hashed")
            .role(Role.ADMIN)
            .enabled(true)
            .build();

        when(customUserDetailsService.loadUserByUsername("asha@vayu.test"))
            .thenReturn(new CustomUserDetails(promotedUser));

        // Even with a token minted while role was USER, DB role takes effect immediately
        mockMvc.perform(get("/api/admin/overview").header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken))
            .andExpect(status().isOk());

        mockMvc.perform(get("/api/activities").header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.status").value(403));
    }
}

