package com.sustainability.activity;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.sustainability.activity.controller.ActivityImageController;
import com.sustainability.activity.dto.ActivityRequest;
import com.sustainability.activity.dto.ActivityResponse;
import com.sustainability.activity.dto.ImageAnalysisDtos.ImageActivityAnalysisResponse;
import com.sustainability.activity.entity.ActivitySource;
import com.sustainability.activity.service.ActivityService;
import com.sustainability.activity.service.GeminiImageAnalysisService;
import com.sustainability.auth.security.AuthEntryPoint;
import com.sustainability.auth.security.CustomAccessDeniedHandler;
import com.sustainability.auth.security.CustomUserDetails;
import com.sustainability.auth.security.CustomUserDetailsService;
import com.sustainability.auth.security.JwtAuthenticationFilter;
import com.sustainability.auth.security.JwtService;
import com.sustainability.common.RateLimiter;
import com.sustainability.config.AppProperties;
import com.sustainability.config.CorsConfig;
import com.sustainability.config.SecurityConfig;
import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.emission.entity.EmissionFactor;
import com.sustainability.emission.repository.EmissionFactorRepository;
import com.sustainability.emission.service.EmissionCalculator;
import com.sustainability.exception.GlobalExceptionHandler;
import com.sustainability.exception.TooManyRequestsException;
import com.sustainability.recommendation.service.GeminiRecommendationClient;
import com.sustainability.recommendation.service.GeminiRecommendationClient.StructuredJsonResult;
import com.sustainability.user.entity.Role;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.containsString;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyDouble;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class GeminiImageAnalysisTest {

    @Nested
    class ServiceTests {
        private UserRepository userRepository;
        private EmissionFactorRepository factorRepository;
        private ActivityService activityService;
        private GeminiRecommendationClient geminiClient;
        private RateLimiter rateLimiter;
        private GeminiImageAnalysisService service;
        private final ObjectMapper mapper = new ObjectMapper();

        @BeforeEach
        void setUp() {
            userRepository = mock(UserRepository.class);
            factorRepository = mock(EmissionFactorRepository.class);
            activityService = mock(ActivityService.class);
            geminiClient = mock(GeminiRecommendationClient.class);
            rateLimiter = mock(RateLimiter.class);
            AppProperties props = new AppProperties();
            props.setTimezone("Asia/Kolkata");
            service = new GeminiImageAnalysisService(
                userRepository,
                factorRepository,
                new EmissionCalculator(),
                activityService,
                geminiClient,
                rateLimiter,
                props
            );
        }

        @AfterEach
        void clearCtx() {
            SecurityContextHolder.clearContext();
        }

        @Test
        void analyzesImageCalculatesFactorAndAutoLogsActivity() {
            User user = User.builder().id(12L).name("Asha").email("asha@vayu.test").role(Role.USER).enabled(true).build();
            EmissionFactor vegMeal = EmissionFactor.builder()
                .id(7L)
                .category(ActivityCategory.FOOD)
                .activityType("MEAL_VEGETARIAN")
                .displayName("Vegetarian meal")
                .unit("serving")
                .factorKgCo2e(new BigDecimal("0.750000"))
                .maxQuantity(new BigDecimal("20.0000"))
                .sourceName("Poore & Nemecek")
                .sourceYear("2018")
                .active(true)
                .verified(true)
                .build();

            SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken("asha@vayu.test", "n/a", List.of())
            );
            when(userRepository.findByEmail("asha@vayu.test")).thenReturn(Optional.of(user));
            when(rateLimiter.allowRequest(eq("image-analyze:12"), eq(15), any(Duration.class))).thenReturn(true);
            when(factorRepository.findByActiveTrueOrderBySortOrderAscDisplayNameAsc()).thenReturn(List.of(vegMeal));

            ObjectNode json = mapper.createObjectNode();
            json.put("detectedItem", "Vegetarian thali plate");
            json.put("category", "FOOD");
            json.put("matchedActivityType", "MEAL_VEGETARIAN");
            json.put("quantity", 2);
            json.put("unit", "serving");
            json.put("estimatedFactorKgCo2e", 0.75);
            json.put("confidence", "HIGH");
            json.put("reasoning", "Two vegetarian meal servings identified on the plate.");

            when(geminiClient.generateJsonFromParts(anyList(), anyDouble(), any(), any()))
                .thenReturn(new StructuredJsonResult(true, json, null));
            when(activityService.createActivityForUser(eq(user), any(ActivityRequest.class), eq(ActivitySource.MANUAL), eq(null)))
                .thenReturn(ActivityResponse.builder().id(901L).emissionKgCo2e(new BigDecimal("1.5000")).build());

            MockMultipartFile file = new MockMultipartFile(
                "file", "meal.jpg", "image/jpeg", new byte[]{1, 2, 3, 4}
            );

            ImageActivityAnalysisResponse res = service.analyzeAndOptionallyLog(file, true, LocalDate.of(2026, 12, 6));

            assertThat(res.matched()).isTrue();
            assertThat(res.logged()).isTrue();
            assertThat(res.loggedActivityId()).isEqualTo(901L);
            assertThat(res.factorKgCo2e()).isEqualByComparingTo("0.750000");
            assertThat(res.estimatedEmissionKgCo2e()).isEqualByComparingTo("1.5000");
            assertThat(res.displayName()).isEqualTo("Vegetarian meal");
            verify(activityService).createActivityForUser(eq(user), any(ActivityRequest.class), eq(ActivitySource.MANUAL), eq(null));
        }

        @Test
        void validatesImageFormatRateLimitAndPreviewModeWithoutLogging() {
            User user = User.builder().id(12L).name("Asha").email("asha@vayu.test").role(Role.USER).enabled(true).build();
            EmissionFactor elec = EmissionFactor.builder()
                .id(8L)
                .category(ActivityCategory.ELECTRICITY)
                .activityType("GRID_ELECTRICITY")
                .displayName("Home electricity")
                .unit("kWh")
                .factorKgCo2e(new BigDecimal("0.710000"))
                .maxQuantity(new BigDecimal("5000.0000"))
                .sourceName("CEA")
                .sourceYear("2025")
                .active(true)
                .verified(true)
                .build();

            SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken("asha@vayu.test", "n/a", List.of())
            );
            when(userRepository.findByEmail("asha@vayu.test")).thenReturn(Optional.of(user));
            when(rateLimiter.allowRequest(eq("image-analyze:12"), eq(15), any(Duration.class))).thenReturn(true);
            when(factorRepository.findByActiveTrueOrderBySortOrderAscDisplayNameAsc()).thenReturn(List.of(elec));

            MockMultipartFile badFile = new MockMultipartFile("file", "bad.txt", "text/plain", new byte[]{1});
            assertThatThrownBy(() -> service.analyzeAndOptionallyLog(badFile, true, null))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Unsupported image format");

            ObjectNode json = mapper.createObjectNode();
            json.put("detectedItem", "Electricity meter bill 10 kWh");
            json.put("category", "ELECTRICITY");
            json.put("matchedActivityType", "GRID_ELECTRICITY");
            json.put("quantity", 10);
            json.put("unit", "kWh");
            json.put("confidence", "MEDIUM");
            json.put("reasoning", "Utility bill shows 10 kWh.");

            when(geminiClient.generateJsonFromParts(anyList(), anyDouble(), any(), any()))
                .thenReturn(new StructuredJsonResult(true, json, null));

            MockMultipartFile pngFile = new MockMultipartFile("file", "bill.png", "image/png", new byte[]{1, 2, 3});
            ImageActivityAnalysisResponse preview = service.analyzeAndOptionallyLog(pngFile, false, null);

            assertThat(preview.matched()).isTrue();
            assertThat(preview.logged()).isFalse();
            assertThat(preview.estimatedEmissionKgCo2e()).isEqualByComparingTo("7.1000");
            verify(activityService, never()).createActivityForUser(any(), any(), any(), any());

            when(rateLimiter.allowRequest(eq("image-analyze:12"), eq(15), any(Duration.class))).thenReturn(false);
            assertThatThrownBy(() -> service.analyzeAndOptionallyLog(pngFile, false, null))
                .isInstanceOf(TooManyRequestsException.class);
        }
    }

    @Nested
    @WebMvcTest(controllers = ActivityImageController.class)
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
    class EndpointSecurityTests {

        @Autowired private MockMvc mockMvc;
        @Autowired private JwtService jwtService;

        @MockitoBean private CustomUserDetailsService customUserDetailsService;
        @MockitoBean private GeminiImageAnalysisService imageAnalysisService;

        private String userToken;
        private String adminToken;

        @BeforeEach
        void setupTokens() {
            User u = User.builder().id(1L).name("User").email("u@vayu.test").passwordHash("x").role(Role.USER).enabled(true).build();
            User a = User.builder().id(2L).name("Admin").email("a@vayu.test").passwordHash("x").role(Role.ADMIN).enabled(true).build();
            when(customUserDetailsService.loadUserByUsername("u@vayu.test")).thenReturn(new CustomUserDetails(u));
            when(customUserDetailsService.loadUserByUsername("a@vayu.test")).thenReturn(new CustomUserDetails(a));
            userToken = jwtService.generateToken("u@vayu.test", Role.USER);
            adminToken = jwtService.generateToken("a@vayu.test", Role.ADMIN);
        }

        @Test
        void enforcesUserRoleAndAcceptsMultipartImage() throws Exception {
            MockMultipartFile img = new MockMultipartFile("file", "photo.png", "image/png", new byte[]{1, 2, 3});

            mockMvc.perform(multipart("/api/activities/analyze-image").file(img))
                .andExpect(status().isUnauthorized());

            mockMvc.perform(multipart("/api/activities/analyze-image").file(img)
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isForbidden());

            when(imageAnalysisService.analyzeAndOptionallyLog(any(), eq(true), any()))
                .thenReturn(new ImageActivityAnalysisResponse(
                    true, true, 50L, "Petrol car trip", "HIGH", "Detected car trip.",
                    ActivityCategory.TRANSPORTATION, "CAR_PETROL", "Petrol car",
                    new BigDecimal("12.00"), "km", new BigDecimal("0.170000"),
                    "DESNZ", "2025", new BigDecimal("2.0400"), new BigDecimal("0.170000"), null
                ));

            mockMvc.perform(multipart("/api/activities/analyze-image")
                    .file(img)
                    .param("autoLog", "true")
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("\"logged\":true")))
                .andExpect(content().string(containsString("Petrol car")));

            when(imageAnalysisService.analyzeBase64AndOptionallyLog(any(), eq("image/png"), eq(true), any()))
                .thenReturn(new ImageActivityAnalysisResponse(
                    true, true, 51L, "Vegetarian meal", "HIGH", "Detected meal.",
                    ActivityCategory.FOOD, "MEAL_VEGETARIAN", "Vegetarian meal",
                    new BigDecimal("1.00"), "serving", new BigDecimal("0.750000"),
                    "DESNZ", "2025", new BigDecimal("0.7500"), new BigDecimal("0.750000"), null
                ));

            mockMvc.perform(post("/api/activities/analyze-image")
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("{\"imageBase64\":\"data:image/png;base64,AQID\",\"mimeType\":\"image/png\",\"autoLog\":true}"))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("\"loggedActivityId\":51")))
                .andExpect(content().string(containsString("Vegetarian meal")));
        }
    }
}
