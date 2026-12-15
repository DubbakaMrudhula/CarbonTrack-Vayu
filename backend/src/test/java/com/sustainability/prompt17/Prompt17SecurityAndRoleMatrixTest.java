package com.sustainability.prompt17;

import com.sustainability.analytics.controller.AnalyticsController;
import com.sustainability.analytics.dto.FlowDtos.FlowNodeDto;
import com.sustainability.analytics.dto.FlowDtos.FlowResponse;
import com.sustainability.analytics.service.AnalyticsService;
import com.sustainability.analytics.service.FlowService;
import com.sustainability.auth.security.AuthEntryPoint;
import com.sustainability.auth.security.CustomAccessDeniedHandler;
import com.sustainability.auth.security.CustomUserDetails;
import com.sustainability.auth.security.CustomUserDetailsService;
import com.sustainability.auth.security.JwtAuthenticationFilter;
import com.sustainability.auth.security.JwtService;
import com.sustainability.badge.controller.BadgeController;
import com.sustainability.badge.dto.BadgeResponse;
import com.sustainability.badge.service.BadgeService;
import com.sustainability.config.AppProperties;
import com.sustainability.config.CorsConfig;
import com.sustainability.config.SecurityConfig;
import com.sustainability.exception.GlobalExceptionHandler;
import com.sustainability.geo.controller.GeoController;
import com.sustainability.geo.dto.GeoDtos.GeoConfigResponse;
import com.sustainability.geo.dto.GeoDtos.GeoRouteResponse;
import com.sustainability.geo.dto.GeoDtos.GeoSearchResult;
import com.sustainability.geo.service.GeoService;
import com.sustainability.user.entity.Role;
import com.sustainability.user.entity.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

import static org.hamcrest.Matchers.containsString;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyDouble;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = {
    AnalyticsController.class,
    GeoController.class,
    BadgeController.class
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
class Prompt17SecurityAndRoleMatrixTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private JwtService jwtService;

    @MockitoBean private CustomUserDetailsService customUserDetailsService;
    @MockitoBean private AnalyticsService analyticsService;
    @MockitoBean private FlowService flowService;
    @MockitoBean private GeoService geoService;
    @MockitoBean private BadgeService badgeService;

    private String userToken;
    private String adminToken;

    @BeforeEach
    void setupTokens() {
        User u = User.builder().id(1L).name("User").email("u@vayu.test").passwordHash("x").role(Role.USER).enabled(true).termsAcceptedAt(Instant.now()).build();
        User a = User.builder().id(2L).name("Admin").email("a@vayu.test").passwordHash("x").role(Role.ADMIN).enabled(true).termsAcceptedAt(Instant.now()).build();
        when(customUserDetailsService.loadUserByUsername("u@vayu.test")).thenReturn(new CustomUserDetails(u));
        when(customUserDetailsService.loadUserByUsername("a@vayu.test")).thenReturn(new CustomUserDetails(a));
        userToken = jwtService.generateToken("u@vayu.test", Role.USER);
        adminToken = jwtService.generateToken("a@vayu.test", Role.ADMIN);
    }

    @Test
    void unauthenticatedRequestsReturn401OnAllNewEndpoints() throws Exception {
        mockMvc.perform(get("/api/analytics/flow")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/geo/config")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/geo/search").param("q", "delhi")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/geo/route").param("fromLat", "17.3").param("fromLon", "78.4").param("toLat", "17.4").param("toLon", "78.5")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/geo/straight-line").param("fromLat", "17.3").param("fromLon", "78.4").param("toLat", "12.9").param("toLon", "77.5")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/badges")).andExpect(status().isUnauthorized());
    }

    @Test
    void adminRequestsReturn403OnAllNewUserEndpoints() throws Exception {
        String hdr = "Bearer " + adminToken;
        mockMvc.perform(get("/api/analytics/flow").header(HttpHeaders.AUTHORIZATION, hdr)).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/geo/config").header(HttpHeaders.AUTHORIZATION, hdr)).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/geo/search").param("q", "delhi").header(HttpHeaders.AUTHORIZATION, hdr)).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/geo/route").param("fromLat", "17.3").param("fromLon", "78.4").param("toLat", "17.4").param("toLon", "78.5").header(HttpHeaders.AUTHORIZATION, hdr)).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/geo/straight-line").param("fromLat", "17.3").param("fromLon", "78.4").param("toLat", "12.9").param("toLon", "77.5").header(HttpHeaders.AUTHORIZATION, hdr)).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/badges").header(HttpHeaders.AUTHORIZATION, hdr)).andExpect(status().isForbidden());
    }

    @Test
    void userRequestsSucceedAndExposeExpectedDtoFields() throws Exception {
        String hdr = "Bearer " + userToken;

        when(flowService.getFlow(any(), any())).thenReturn(new FlowResponse(
            true, null, new BigDecimal("10.0000"),
            List.of(new FlowNodeDto("total", 0, "TOTAL", "TOTAL", "Total", "Total", null, null, new BigDecimal("10.0000"), new BigDecimal("100.00"))),
            List.of()
        ));
        when(geoService.getConfig()).thenReturn(new GeoConfigResponse(true, true, true, "OpenStreetMap contributors"));
        when(geoService.searchPlaces(anyString())).thenReturn(List.of(new GeoSearchResult("Hyderabad", 17.385, 78.4867, "city", 0.9)));
        when(geoService.getRoute(anyDouble(), anyDouble(), anyDouble(), anyDouble(), anyString())).thenReturn(
            new GeoRouteResponse(new BigDecimal("12.40"), new BigDecimal("10.10"), 22, "CAR", List.of(List.of(17.38, 78.48), List.of(17.44, 78.38)), 2, false, "OSRM", "OpenStreetMap contributors")
        );
        when(geoService.getStraightLine(anyDouble(), anyDouble(), anyDouble(), anyDouble())).thenReturn(
            new GeoRouteResponse(new BigDecimal("500.00"), new BigDecimal("500.00"), null, "STRAIGHT_LINE", List.of(List.of(17.38, 78.48), List.of(12.97, 77.59)), 2, false, "HAVERSINE", "OpenStreetMap contributors")
        );
        when(badgeService.getBadges()).thenReturn(List.of(
            new BadgeResponse(1L, "STREAK_7_DAYS", "7-Day Streak", "desc", true, Instant.now(), new BigDecimal("7"), new BigDecimal("7"), "STREAK", new BigDecimal("7"))
        ));

        mockMvc.perform(get("/api/analytics/flow").header(HttpHeaders.AUTHORIZATION, hdr))
            .andExpect(status().isOk())
            .andExpect(content().string(containsString("10.0000")));

        mockMvc.perform(get("/api/geo/config").header(HttpHeaders.AUTHORIZATION, hdr))
            .andExpect(status().isOk())
            .andExpect(content().string(containsString("OpenStreetMap contributors")));

        mockMvc.perform(get("/api/geo/search").param("q", "Hyderabad").header(HttpHeaders.AUTHORIZATION, hdr))
            .andExpect(status().isOk())
            .andExpect(content().string(containsString("Hyderabad")));

        mockMvc.perform(get("/api/geo/route").param("fromLat", "17.38").param("fromLon", "78.48").param("toLat", "17.44").param("toLon", "78.38").param("profile", "CAR").header(HttpHeaders.AUTHORIZATION, hdr))
            .andExpect(status().isOk())
            .andExpect(content().string(containsString("OSRM")));

        mockMvc.perform(get("/api/geo/straight-line").param("fromLat", "17.38").param("fromLon", "78.48").param("toLat", "12.97").param("toLon", "77.59").header(HttpHeaders.AUTHORIZATION, hdr))
            .andExpect(status().isOk())
            .andExpect(content().string(containsString("STRAIGHT_LINE")));

        mockMvc.perform(get("/api/badges").header(HttpHeaders.AUTHORIZATION, hdr))
            .andExpect(status().isOk())
            .andExpect(content().string(containsString("criteriaType")))
            .andExpect(content().string(containsString("STREAK")));
    }
}
