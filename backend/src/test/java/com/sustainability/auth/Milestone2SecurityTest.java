package com.sustainability.auth;

import com.sustainability.analytics.controller.AnalyticsController;
import com.sustainability.analytics.service.AnalyticsService;
import com.sustainability.auth.security.AuthEntryPoint;
import com.sustainability.auth.security.CustomAccessDeniedHandler;
import com.sustainability.auth.security.CustomUserDetails;
import com.sustainability.auth.security.CustomUserDetailsService;
import com.sustainability.auth.security.JwtAuthenticationFilter;
import com.sustainability.auth.security.JwtService;
import com.sustainability.badge.controller.BadgeController;
import com.sustainability.badge.service.BadgeService;
import com.sustainability.benchmark.controller.BenchmarkController;
import com.sustainability.benchmark.service.BenchmarkService;
import com.sustainability.config.AppProperties;
import com.sustainability.config.CorsConfig;
import com.sustainability.config.SecurityConfig;
import com.sustainability.exception.GlobalExceptionHandler;
import com.sustainability.goal.controller.GoalController;
import com.sustainability.goal.service.GoalService;
import com.sustainability.notification.controller.NotificationController;
import com.sustainability.notification.service.NotificationService;
import com.sustainability.recommendation.controller.RecommendationController;
import com.sustainability.recommendation.service.RecommendationService;
import com.sustainability.user.entity.Role;
import com.sustainability.user.entity.User;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = {
    AnalyticsController.class,
    RecommendationController.class,
    GoalController.class,
    BenchmarkController.class,
    BadgeController.class,
    NotificationController.class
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
class Milestone2SecurityTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private CustomUserDetailsService customUserDetailsService;

    @MockitoBean
    private AnalyticsService analyticsService;

    @MockitoBean
    private RecommendationService recommendationService;

    @MockitoBean
    private GoalService goalService;

    @MockitoBean
    private BenchmarkService benchmarkService;

    @MockitoBean
    private BadgeService badgeService;

    @MockitoBean
    private NotificationService notificationService;

    private String adminToken;
    private String userToken;

    @BeforeEach
    void setUp() {
        SecretKey key = Keys.hmacShaKeyFor(
            "test_environment_secret_key_must_be_at_least_256_bits_long_for_vayu_test_suite_2026"
                .getBytes(StandardCharsets.UTF_8)
        );

        adminToken = Jwts.builder()
            .subject("admin@vayu.test")
            .claim("role", "ROLE_ADMIN")
            .issuedAt(Date.from(Instant.now()))
            .expiration(Date.from(Instant.now().plusSeconds(3600)))
            .signWith(key)
            .compact();

        userToken = Jwts.builder()
            .subject("user@vayu.test")
            .claim("role", "ROLE_USER")
            .issuedAt(Date.from(Instant.now()))
            .expiration(Date.from(Instant.now().plusSeconds(3600)))
            .signWith(key)
            .compact();

        User adminUser = User.builder()
            .id(1L)
            .name("Platform Admin")
            .email("admin@vayu.test")
            .passwordHash("hashed")
            .role(Role.ADMIN)
            .enabled(true)
            .build();

        User normalUser = User.builder()
            .id(2L)
            .name("Regular User")
            .email("user@vayu.test")
            .passwordHash("hashed")
            .role(Role.USER)
            .enabled(true)
            .build();

        when(customUserDetailsService.loadUserByUsername("admin@vayu.test"))
            .thenReturn(new CustomUserDetails(adminUser));
        when(customUserDetailsService.loadUserByUsername("user@vayu.test"))
            .thenReturn(new CustomUserDetails(normalUser));
    }

    @Test
    @DisplayName("Admin accounts receive 403 Forbidden on all Milestone 2 endpoints")
    void adminReceives403OnMilestone2Endpoints() throws Exception {
        mockMvc.perform(get("/api/analytics/totals").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.status").value(403));

        mockMvc.perform(get("/api/recommendations").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.status").value(403));

        mockMvc.perform(get("/api/goals").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.status").value(403));

        mockMvc.perform(get("/api/benchmark").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.status").value(403));

        mockMvc.perform(get("/api/badges").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.status").value(403));

        mockMvc.perform(get("/api/notifications").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.status").value(403));
    }

    @Test
    @DisplayName("User accounts are authorized to access Milestone 2 endpoints")
    void userCanAccessMilestone2Endpoints() throws Exception {
        mockMvc.perform(get("/api/analytics/totals").header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken))
            .andExpect(status().isOk());

        mockMvc.perform(get("/api/recommendations").header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken))
            .andExpect(status().isOk());

        mockMvc.perform(get("/api/goals").header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken))
            .andExpect(status().isOk());

        mockMvc.perform(get("/api/benchmark").header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken))
            .andExpect(status().isOk());

        mockMvc.perform(get("/api/badges").header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken))
            .andExpect(status().isOk());

        mockMvc.perform(get("/api/notifications").header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken))
            .andExpect(status().isOk());
    }
}

