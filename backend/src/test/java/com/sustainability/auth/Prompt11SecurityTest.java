package com.sustainability.auth;

import com.sustainability.analytics.controller.ActivityNotesController;
import com.sustainability.analytics.dto.ActivityNoteResponse;
import com.sustainability.analytics.service.UnusualActivityService;
import com.sustainability.auth.security.AuthEntryPoint;
import com.sustainability.auth.security.CustomAccessDeniedHandler;
import com.sustainability.auth.security.CustomUserDetails;
import com.sustainability.auth.security.CustomUserDetailsService;
import com.sustainability.auth.security.JwtAuthenticationFilter;
import com.sustainability.auth.security.JwtService;
import com.sustainability.config.AppProperties;
import com.sustainability.config.CorsConfig;
import com.sustainability.config.SecurityConfig;
import com.sustainability.exception.GlobalExceptionHandler;
import com.sustainability.planner.controller.PlannerController;
import com.sustainability.planner.dto.ModeComparisonResponse;
import com.sustainability.planner.dto.WhatIfSuggestionsResponse;
import com.sustainability.planner.service.ModeComparisonService;
import com.sustainability.planner.service.WhatIfService;
import com.sustainability.report.controller.ReportController;
import com.sustainability.report.service.MonthlyReportService;
import com.sustainability.routine.controller.RoutineController;
import com.sustainability.routine.service.RoutineService;
import com.sustainability.user.entity.Role;
import com.sustainability.user.entity.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = {
    PlannerController.class,
    RoutineController.class,
    ActivityNotesController.class,
    ReportController.class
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
class Prompt11SecurityTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @MockitoBean
    private CustomUserDetailsService customUserDetailsService;
    @MockitoBean
    private ModeComparisonService modeComparisonService;
    @MockitoBean
    private WhatIfService whatIfService;
    @MockitoBean
    private RoutineService routineService;
    @MockitoBean
    private UnusualActivityService unusualActivityService;
    @MockitoBean
    private MonthlyReportService monthlyReportService;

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

        when(modeComparisonService.compare(any(), any(), any())).thenReturn(
            new ModeComparisonResponse(new BigDecimal("10"), "km", List.of(), List.of(), null)
        );
        when(whatIfService.getSuggestions(any())).thenReturn(new WhatIfSuggestionsResponse(List.of(), null));
        when(routineService.listRoutines()).thenReturn(List.of());
        when(unusualActivityService.getNotes(any())).thenReturn(new ActivityNoteResponse(List.of(), null));
        when(monthlyReportService.generateMonthlyPdf(any())).thenReturn("%PDF-1.4".getBytes());
    }

    @Test
    void unauthenticatedRequestsReturn401() throws Exception {
        mockMvc.perform(get("/api/planner/compare").param("distance", "10")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/planner/whatif/suggestions")).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/planner/whatif").contentType(MediaType.APPLICATION_JSON).content("{}"))
            .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/routines")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/insights/notes")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/reports/monthly").param("month", "2026-10")).andExpect(status().isUnauthorized());
    }

    @Test
    void adminRequestsReturn403OnAllPrompt11UserEndpoints() throws Exception {
        mockMvc.perform(get("/api/planner/compare").param("distance", "10")
            .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/planner/whatif/suggestions")
            .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)).andExpect(status().isForbidden());
        mockMvc.perform(post("/api/planner/whatif")
            .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
            .contentType(MediaType.APPLICATION_JSON)
            .content("{\"fromActivityType\":\"CAR\",\"toActivityType\":\"METRO\",\"quantityPerOccurrence\":10,\"occurrencesPerWeek\":5,\"weeks\":4}"))
            .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/routines")
            .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/insights/notes")
            .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/reports/monthly").param("month", "2026-10")
            .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)).andExpect(status().isForbidden());
    }

    @Test
    void regularUserRequestsSucceed() throws Exception {
        mockMvc.perform(get("/api/planner/compare").param("distance", "10")
            .header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken)).andExpect(status().isOk());
        mockMvc.perform(get("/api/planner/whatif/suggestions")
            .header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken)).andExpect(status().isOk());
        mockMvc.perform(get("/api/routines")
            .header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken)).andExpect(status().isOk());
        mockMvc.perform(get("/api/insights/notes")
            .header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken)).andExpect(status().isOk());
        mockMvc.perform(get("/api/reports/monthly").param("month", "2026-10")
            .header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken)).andExpect(status().isOk());
    }
}
