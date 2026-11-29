package com.sustainability.auth;

import com.sustainability.admin.controller.AdminCommunityController;
import com.sustainability.admin.controller.AdminOrganizationController;
import com.sustainability.admin.dto.AdminOrganizationListDto;
import com.sustainability.admin.service.AdminCommunityService;
import com.sustainability.admin.service.AdminOrganizationService;
import com.sustainability.auth.security.AuthEntryPoint;
import com.sustainability.auth.security.CustomAccessDeniedHandler;
import com.sustainability.auth.security.CustomUserDetails;
import com.sustainability.auth.security.CustomUserDetailsService;
import com.sustainability.auth.security.JwtAuthenticationFilter;
import com.sustainability.auth.security.JwtService;
import com.sustainability.challenge.controller.ChallengeController;
import com.sustainability.challenge.service.ChallengeService;
import com.sustainability.community.controller.CommunityController;
import com.sustainability.community.dto.CommunityMeResponse;
import com.sustainability.community.dto.CommunityStatsResponse;
import com.sustainability.community.service.CommunityChallengeService;
import com.sustainability.community.service.CommunityService;
import com.sustainability.community.service.CommunityStatsService;
import com.sustainability.config.AppProperties;
import com.sustainability.config.CorsConfig;
import com.sustainability.config.SecurityConfig;
import com.sustainability.exception.GlobalExceptionHandler;
import com.sustainability.leaderboard.controller.LeaderboardController;
import com.sustainability.leaderboard.dto.LeaderboardResponse;
import com.sustainability.leaderboard.service.LeaderboardService;
import com.sustainability.organization.controller.OrganizationController;
import com.sustainability.organization.dto.OrganizationDashboardResponse;
import com.sustainability.organization.service.OrganizationCsvExporter;
import com.sustainability.organization.service.OrganizationService;
import com.sustainability.user.entity.Role;
import com.sustainability.user.entity.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = {
    CommunityController.class,
    LeaderboardController.class,
    ChallengeController.class,
    OrganizationController.class,
    AdminCommunityController.class,
    AdminOrganizationController.class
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
class Prompt16SecurityAndRoleMatrixTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private JwtService jwtService;

    @MockitoBean private CustomUserDetailsService customUserDetailsService;
    @MockitoBean private CommunityService communityService;
    @MockitoBean private CommunityStatsService communityStatsService;
    @MockitoBean private CommunityChallengeService communityChallengeService;
    @MockitoBean private LeaderboardService leaderboardService;
    @MockitoBean private ChallengeService challengeService;
    @MockitoBean private OrganizationService organizationService;
    @MockitoBean private OrganizationCsvExporter csvExporter;
    @MockitoBean private AdminCommunityService adminCommunityService;
    @MockitoBean private AdminOrganizationService adminOrganizationService;

    private String adminToken;
    private String userToken;

    @BeforeEach
    void setUp() {
        User admin = User.builder().id(1L).name("Admin").email("admin@vayu.test").passwordHash("x").role(Role.ADMIN).enabled(true).build();
        User user = User.builder().id(2L).name("User").email("user@vayu.test").passwordHash("x").role(Role.USER).enabled(true).build();
        when(customUserDetailsService.loadUserByUsername("admin@vayu.test")).thenReturn(new CustomUserDetails(admin));
        when(customUserDetailsService.loadUserByUsername("user@vayu.test")).thenReturn(new CustomUserDetails(user));

        adminToken = jwtService.generateToken("admin@vayu.test", Role.ADMIN);
        userToken = jwtService.generateToken("user@vayu.test", Role.USER);
    }

    @Test
    void unauthenticatedRequestsReceive401AndWrongRoleReceives403() throws Exception {
        List<String> userGetPaths = List.of(
            "/api/community/me",
            "/api/community/username-available?username=greenwalk",
            "/api/community/profiles/greenwalk",
            "/api/community/stats",
            "/api/community/challenge",
            "/api/leaderboard",
            "/api/leaderboard/me",
            "/api/organizations/mine",
            "/api/organizations/mine/members",
            "/api/organizations/mine/dashboard",
            "/api/organizations/mine/dashboard/export"
        );

        for (String path : userGetPaths) {
            mockMvc.perform(get(path)).andExpect(status().isUnauthorized());
            mockMvc.perform(get(path).header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isForbidden());
        }

        mockMvc.perform(put("/api/community/me").contentType(MediaType.APPLICATION_JSON).content("{}"))
            .andExpect(status().isUnauthorized());
        mockMvc.perform(put("/api/community/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken).contentType(MediaType.APPLICATION_JSON).content("{}"))
            .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/challenges/1/join")).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/challenges/1/join").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)).andExpect(status().isForbidden());

        mockMvc.perform(post("/api/organizations/join").contentType(MediaType.APPLICATION_JSON).content("{}"))
            .andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/organizations/join").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken).contentType(MediaType.APPLICATION_JSON).content("{}"))
            .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/organizations/mine/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken).contentType(MediaType.APPLICATION_JSON).content("{}"))
            .andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/organizations/mine/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
            .andExpect(status().isForbidden());

        // Admin endpoints blocked for anonymous (401) and USER (403)
        List<String> adminGetPaths = List.of(
            "/api/admin/community/profiles",
            "/api/admin/organizations"
        );
        for (String path : adminGetPaths) {
            mockMvc.perform(get(path)).andExpect(status().isUnauthorized());
            mockMvc.perform(get(path).header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken))
                .andExpect(status().isForbidden());
        }

        mockMvc.perform(patch("/api/admin/community/profiles/2/hide").header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken).contentType(MediaType.APPLICATION_JSON).content("{\"hidden\":true,\"reason\":\"x\"}"))
            .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/admin/community/profiles/2/reset-username").header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken))
            .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/admin/organizations").header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken).contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"Org\"}"))
            .andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/admin/organizations/1").header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken))
            .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/admin/organizations/1/regenerate-manager-code").header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken))
            .andExpect(status().isForbidden());
    }

    @Test
    void authorizedCallsSucceedAndCorsExposesContentDispositionOnExport() throws Exception {
        when(communityService.getMe()).thenReturn(new CommunityMeResponse(null, false, true, false, false, null, null, null, null));
        when(leaderboardService.resolveDate(any())).thenReturn(LocalDate.of(2026, 11, 20));
        when(leaderboardService.getGlobalLeaderboard(any(), any())).thenReturn(new LeaderboardResponse(false, "NEEDS_MORE_PARTICIPANTS", null, 30, List.of()));
        when(communityStatsService.resolveDate(any())).thenReturn(LocalDate.of(2026, 11, 20));
        when(communityStatsService.getCommunityStats(any(Integer.class), any())).thenReturn(new CommunityStatsResponse(false, "NEEDS_MORE_PARTICIPANTS", null, null, null, List.of()));
        when(challengeService.joinWeeklyChallenge(any(), any())).thenReturn(Map.of("templateId", 1L, "status", "ACTIVE"));
        when(organizationService.getMine()).thenReturn(Optional.empty());
        when(organizationService.requireAvailableDashboardForExport(any())).thenReturn(
            new OrganizationDashboardResponse(true, null, "2026-11", 3, 3, null, List.of(), null, null, List.of(), List.of())
        );
        when(csvExporter.exportMonthlyCsv(any())).thenReturn("Member,Month\n".getBytes(StandardCharsets.UTF_8));
        when(adminCommunityService.listProfiles(any(), any(), any(), any())).thenReturn(Page.empty());
        when(adminOrganizationService.listOrganizations()).thenReturn(List.of(new AdminOrganizationListDto(1L, "Eco", 3L, Instant.now())));

        mockMvc.perform(get("/api/community/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken))
            .andExpect(status().isOk());
        mockMvc.perform(get("/api/leaderboard").header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken))
            .andExpect(status().isOk());
        mockMvc.perform(post("/api/challenges/1/join").header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken))
            .andExpect(status().isOk());
        mockMvc.perform(get("/api/organizations/mine").header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken))
            .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/organizations/mine/dashboard/export?month=2026-11")
                .header(HttpHeaders.ORIGIN, "http://localhost:5173")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken))
            .andExpect(status().isOk())
            .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"vayu-org-2026-11.csv\""))
            .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_EXPOSE_HEADERS, "Content-Disposition"));

        mockMvc.perform(options("/api/organizations/mine/dashboard/export")
                .header(HttpHeaders.ORIGIN, "http://localhost:5173")
                .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET"))
            .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_EXPOSE_HEADERS, "Content-Disposition"));

        mockMvc.perform(get("/api/admin/community/profiles").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
            .andExpect(status().isOk());
        mockMvc.perform(get("/api/admin/organizations").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
            .andExpect(status().isOk());
    }
}
