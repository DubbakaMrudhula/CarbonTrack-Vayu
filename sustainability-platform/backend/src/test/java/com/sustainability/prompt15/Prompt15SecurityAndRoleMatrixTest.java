package com.sustainability.prompt15;

import com.sustainability.auth.security.AuthEntryPoint;
import com.sustainability.auth.security.CustomAccessDeniedHandler;
import com.sustainability.auth.security.CustomUserDetails;
import com.sustainability.auth.security.CustomUserDetailsService;
import com.sustainability.auth.security.JwtAuthenticationFilter;
import com.sustainability.auth.security.JwtService;
import com.sustainability.baseline.controller.BaselineController;
import com.sustainability.baseline.service.BaselineService;
import com.sustainability.challenge.controller.ChallengeController;
import com.sustainability.challenge.service.ChallengeService;
import com.sustainability.config.AppProperties;
import com.sustainability.config.CorsConfig;
import com.sustainability.config.SecurityConfig;
import com.sustainability.crew.controller.CrewController;
import com.sustainability.crew.dto.CrewDtos.CrewWeekAggregateDto;
import com.sustainability.crew.service.CrewService;
import com.sustainability.emission.controller.PublicEmissionFactorController;
import com.sustainability.emission.service.EmissionFactorService;
import com.sustainability.exception.GlobalExceptionHandler;
import com.sustainability.explore.controller.ExploreController;
import com.sustainability.explore.service.ExploreService;
import com.sustainability.user.entity.Role;
import com.sustainability.user.entity.User;
import com.sustainability.wrapped.controller.WrappedController;
import com.sustainability.wrapped.service.WrappedService;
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

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = {
    WrappedController.class,
    PublicEmissionFactorController.class,
    ChallengeController.class,
    ExploreController.class,
    BaselineController.class,
    CrewController.class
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
class Prompt15SecurityAndRoleMatrixTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private JwtService jwtService;

    @MockitoBean private CustomUserDetailsService customUserDetailsService;
    @MockitoBean private WrappedService wrappedService;
    @MockitoBean private EmissionFactorService emissionFactorService;
    @MockitoBean private ChallengeService challengeService;
    @MockitoBean private ExploreService exploreService;
    @MockitoBean private BaselineService baselineService;
    @MockitoBean private CrewService crewService;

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
    void everyPrompt15UserEndpointRejectsAnonymous401AndAdmin403AndPublicEndpointIsOpen() throws Exception {
        when(emissionFactorService.listPublicVerifiedFactors()).thenReturn(List.of());
        mockMvc.perform(get("/api/public/emission-factors")).andExpect(status().isOk());

        List<String> gets = List.of(
            "/api/wrapped?period=MONTH&value=2026-11",
            "/api/challenges/available",
            "/api/challenges/current",
            "/api/challenges/history",
            "/api/analytics/heatmap?year=2026",
            "/api/analytics/day?date=2026-11-20",
            "/api/garden?date=2026-11-20",
            "/api/budget/today?date=2026-11-20",
            "/api/baseline",
            "/api/crews",
            "/api/crews/1",
            "/api/crews/1/week"
        );
        for (String path : gets) {
            mockMvc.perform(get(path)).andExpect(status().isUnauthorized());
            mockMvc.perform(get(path).header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isForbidden());
        }

        mockMvc.perform(post("/api/baseline").contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/baseline").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken).contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/baseline").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)).andExpect(status().isForbidden());
        mockMvc.perform(patch("/api/baseline/dismiss").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)).andExpect(status().isForbidden());

        mockMvc.perform(post("/api/crews").contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"Abc\",\"nickname\":\"xy\"}")).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/crews").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken).contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"Abc\",\"nickname\":\"xy\"}")).andExpect(status().isForbidden());
        mockMvc.perform(post("/api/crews/join").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken).contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isForbidden());
        mockMvc.perform(patch("/api/crews/1/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken).contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/crews/1/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)).andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/crews/1/members/2").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)).andExpect(status().isForbidden());
        mockMvc.perform(post("/api/crews/1/regenerate-code").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)).andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/crews/1").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)).andExpect(status().isForbidden());
        mockMvc.perform(put("/api/crews/1/challenge").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken).contentType(MediaType.APPLICATION_JSON).content("{\"templateId\":1}")).andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/challenges/1").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)).andExpect(status().isForbidden());

        // User authorized & Crew week aggregate response shape never exposes memberTotals/perMember
        when(baselineService.getBaseline()).thenReturn(Optional.empty());
        mockMvc.perform(get("/api/baseline").header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken)).andExpect(status().isNoContent());

        LocalDate ws = LocalDate.of(2026, 11, 23);
        when(crewService.getWeekAggregate(any(), any())).thenReturn(
            new CrewWeekAggregateDto(false, "NEEDS_MORE_MEMBERS", ws, ws.plusDays(6), 2, null, null, null)
        );
        mockMvc.perform(get("/api/crews/1/week").header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken))
            .andExpect(status().isOk())
            .andExpect(content().string(not(containsString("memberTotals"))))
            .andExpect(content().string(not(containsString("email"))));
    }
}
