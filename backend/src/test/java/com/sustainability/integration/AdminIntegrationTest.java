package com.sustainability.integration;

import com.fasterxml.jackson.databind.JsonNode;
import com.sustainability.activity.dto.ActivityRequest;
import com.sustainability.activity.dto.ActivityResponse;
import com.sustainability.activity.repository.ActivityLogRepository;
import com.sustainability.admin.dto.AdminEmissionFactorRequest;
import com.sustainability.admin.dto.AdminEmissionFactorResponse;
import com.sustainability.admin.dto.AdminOverviewResponse;
import com.sustainability.admin.dto.UpdateUserStatusRequest;
import com.sustainability.admin.repository.AdminAuditLogRepository;
import com.sustainability.auth.dto.AuthResponse;
import com.sustainability.auth.dto.LoginRequest;
import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.emission.repository.EmissionFactorRepository;
import com.sustainability.user.entity.Role;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserPreferenceRepository;
import com.sustainability.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.math.BigDecimal;
import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Testcontainers
@ActiveProfiles("test")
public class AdminIntegrationTest {

    @Container
    @SuppressWarnings("resource")
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine")
        .withDatabaseName("vayu_admin_test")
        .withUsername("vayu_admin")
        .withPassword("vayu_admin");

    @DynamicPropertySource
    static void configureProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
        registry.add("app.admin.email", () -> "bootstrap.admin@vayu.test");
        registry.add("app.admin.password", () -> "AdminBootstrapPass123!");
        registry.add("app.admin.name", () -> "Platform Admin");
    }

    @Autowired
    private TestRestTemplate restTemplate;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private UserPreferenceRepository userPreferenceRepository;

    @Autowired
    private ActivityLogRepository activityLogRepository;

    @Autowired
    private AdminAuditLogRepository adminAuditLogRepository;

    @Autowired
    private EmissionFactorRepository emissionFactorRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private String adminJwt;

    @BeforeEach
    void setUp() {
        activityLogRepository.deleteAll();
        adminAuditLogRepository.deleteAll();
        userRepository.findAll().stream()
            .filter(u -> !u.getEmail().equals("bootstrap.admin@vayu.test"))
            .forEach(userRepository::delete);

        ResponseEntity<AuthResponse> loginRes = restTemplate.postForEntity(
            "/api/auth/login",
            new LoginRequest("bootstrap.admin@vayu.test", "AdminBootstrapPass123!"),
            AuthResponse.class
        );
        assertThat(loginRes.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(loginRes.getBody()).isNotNull();
        assertThat(loginRes.getBody().getUser().getRole()).isEqualTo(Role.ADMIN);
        adminJwt = loginRes.getBody().getToken();
    }

    private HttpHeaders bearerHeaders(String token) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.setBearerAuth(token);
        return headers;
    }

    @Test
    @DisplayName("Bootstrapped admin has no preferences row and enforces PostgreSQL authorization matrix")
    void bootstrapAndAuthorizationMatrix() {
        User admin = userRepository.findByEmail("bootstrap.admin@vayu.test").orElseThrow();
        assertThat(admin.getRole()).isEqualTo(Role.ADMIN);
        assertThat(userPreferenceRepository.findByUserId(admin.getId())).isEmpty();

        // Register a normal user attempting to inject role ADMIN
        String registerPayload = """
            {
              "name": "Asha User",
              "email": "asha.matrix@vayu.test",
              "password": "UserPass1234",
              "acceptedTerms": true,
              "role": "ADMIN"
            }
            """;
        HttpHeaders jsonHeaders = new HttpHeaders();
        jsonHeaders.setContentType(MediaType.APPLICATION_JSON);
        ResponseEntity<AuthResponse> regRes = restTemplate.postForEntity(
            "/api/auth/register",
            new HttpEntity<>(registerPayload, jsonHeaders),
            AuthResponse.class
        );
        assertThat(regRes.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(regRes.getBody().getUser().getRole()).isEqualTo(Role.USER);
        String userJwt = regRes.getBody().getToken();

        // Admin gets 403 on user endpoints
        assertThat(restTemplate.exchange(
            "/api/activities", HttpMethod.GET, new HttpEntity<>(bearerHeaders(adminJwt)), JsonNode.class
        ).getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(restTemplate.exchange(
            "/api/dashboard/summary", HttpMethod.GET, new HttpEntity<>(bearerHeaders(adminJwt)), JsonNode.class
        ).getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(restTemplate.exchange(
            "/api/emission-factors", HttpMethod.GET, new HttpEntity<>(bearerHeaders(adminJwt)), JsonNode.class
        ).getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(restTemplate.exchange(
            "/api/users/me/preferences", HttpMethod.GET, new HttpEntity<>(bearerHeaders(adminJwt)), JsonNode.class
        ).getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);

        // User gets 403 on admin endpoints
        assertThat(restTemplate.exchange(
            "/api/admin/overview", HttpMethod.GET, new HttpEntity<>(bearerHeaders(userJwt)), JsonNode.class
        ).getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(restTemplate.exchange(
            "/api/admin/users", HttpMethod.GET, new HttpEntity<>(bearerHeaders(userJwt)), JsonNode.class
        ).getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(restTemplate.exchange(
            "/api/admin/emission-factors", HttpMethod.GET, new HttpEntity<>(bearerHeaders(userJwt)), JsonNode.class
        ).getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(restTemplate.exchange(
            "/api/admin/audit-log", HttpMethod.GET, new HttpEntity<>(bearerHeaders(userJwt)), JsonNode.class
        ).getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);

        // Admin can access /api/users/me
        ResponseEntity<JsonNode> adminProfile = restTemplate.exchange(
            "/api/users/me", HttpMethod.GET, new HttpEntity<>(bearerHeaders(adminJwt)), JsonNode.class
        );
        assertThat(adminProfile.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(adminProfile.getBody().get("role").asText()).isEqualTo("ADMIN");
    }

    @Test
    @DisplayName("Disable/enable user takes effect immediately on JWT, enforces 403 on login, and records audit log")
    void userStatusToggleAndAudit() {
        String registerPayload = """
            {
              "name": "Vikram Rao",
              "email": "vikram@vayu.test",
              "password": "UserPass1234",
              "acceptedTerms": true
            }
            """;
        HttpHeaders jsonHeaders = new HttpHeaders();
        jsonHeaders.setContentType(MediaType.APPLICATION_JSON);
        ResponseEntity<AuthResponse> regRes = restTemplate.postForEntity(
            "/api/auth/register",
            new HttpEntity<>(registerPayload, jsonHeaders),
            AuthResponse.class
        );
        Long userId = regRes.getBody().getUser().getId();
        String userJwt = regRes.getBody().getToken();

        // Admin lists users and verifies sensitive fields are absent
        ResponseEntity<JsonNode> usersRes = restTemplate.exchange(
            "/api/admin/users?search=vikram",
            HttpMethod.GET,
            new HttpEntity<>(bearerHeaders(adminJwt)),
            JsonNode.class
        );
        assertThat(usersRes.getStatusCode()).isEqualTo(HttpStatus.OK);
        JsonNode firstUser = usersRes.getBody().get("content").get(0);
        assertThat(firstUser.has("passwordHash")).isFalse();
        assertThat(firstUser.has("preference")).isFalse();
        assertThat(firstUser.has("activities")).isFalse();

        // Disable user
        ResponseEntity<JsonNode> disableRes = restTemplate.exchange(
            "/api/admin/users/" + userId + "/status",
            HttpMethod.PATCH,
            new HttpEntity<>(new UpdateUserStatusRequest(false), bearerHeaders(adminJwt)),
            JsonNode.class
        );
        assertThat(disableRes.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(disableRes.getBody().get("enabled").asBoolean()).isFalse();

        // Existing token immediately gets 401
        assertThat(restTemplate.exchange(
            "/api/activities", HttpMethod.GET, new HttpEntity<>(bearerHeaders(userJwt)), JsonNode.class
        ).getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);

        // Login with correct password returns 403 with exact message
        ResponseEntity<JsonNode> disabledLogin = restTemplate.postForEntity(
            "/api/auth/login",
            new LoginRequest("vikram@vayu.test", "UserPass1234"),
            JsonNode.class
        );
        assertThat(disabledLogin.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(disabledLogin.getBody().get("message").asText())
            .isEqualTo("This account is disabled. Contact the administrator.");

        // Re-enable user
        ResponseEntity<JsonNode> enableRes = restTemplate.exchange(
            "/api/admin/users/" + userId + "/status",
            HttpMethod.PATCH,
            new HttpEntity<>(new UpdateUserStatusRequest(true), bearerHeaders(adminJwt)),
            JsonNode.class
        );
        assertThat(enableRes.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(enableRes.getBody().get("enabled").asBoolean()).isTrue();

        // Audit log has USER_ENABLED newest first, then USER_DISABLED
        ResponseEntity<JsonNode> auditRes = restTemplate.exchange(
            "/api/admin/audit-log",
            HttpMethod.GET,
            new HttpEntity<>(bearerHeaders(adminJwt)),
            JsonNode.class
        );
        assertThat(auditRes.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(auditRes.getBody().get("content").get(0).get("action").asText()).isEqualTo("USER_ENABLED");
        assertThat(auditRes.getBody().get("content").get(1).get("action").asText()).isEqualTo("USER_DISABLED");
    }

    @Test
    @DisplayName("Updating emission factor preserves existing activity log snapshots and overview matches SQL aggregates")
    void factorUpdatePreservesSnapshotsAndOverviewMatchesSql() {
        // Register user and log an activity using custom factor
        String registerPayload = """
            {
              "name": "Priya Nair",
              "email": "priya@vayu.test",
              "password": "UserPass1234",
              "acceptedTerms": true
            }
            """;
        HttpHeaders jsonHeaders = new HttpHeaders();
        jsonHeaders.setContentType(MediaType.APPLICATION_JSON);
        ResponseEntity<AuthResponse> regRes = restTemplate.postForEntity(
            "/api/auth/register",
            new HttpEntity<>(registerPayload, jsonHeaders),
            AuthResponse.class
        );
        String userJwt = regRes.getBody().getToken();

        AdminEmissionFactorRequest createReq = AdminEmissionFactorRequest.builder()
            .category(ActivityCategory.TRANSPORTATION)
            .activityType("TEST_SHUTTLE")
            .displayName("Test Shuttle")
            .unit("km")
            .factorKgCo2e(new BigDecimal("0.100000"))
            .maxQuantity(new BigDecimal("1000.0000"))
            .sourceName("Test Publication")
            .sourceYear("2026")
            .sourceUrl("https://vayu.test/source")
            .verified(true)
            .active(true)
            .modeGroup("Car (own)")
            .sortOrder(99)
            .build();

        ResponseEntity<AdminEmissionFactorResponse> createRes = restTemplate.postForEntity(
            "/api/admin/emission-factors",
            new HttpEntity<>(createReq, bearerHeaders(adminJwt)),
            AdminEmissionFactorResponse.class
        );
        assertThat(createRes.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        Long factorId = createRes.getBody().getId();

        try {
            // Log activity: 10 * 0.100000 = 1.0000
            ResponseEntity<ActivityResponse> logRes = restTemplate.postForEntity(
                "/api/activities",
                new HttpEntity<>(ActivityRequest.builder()
                    .category(ActivityCategory.TRANSPORTATION)
                    .activityType("TEST_SHUTTLE")
                    .quantity(new BigDecimal("10.0000"))
                    .unit("km")
                    .logDate(LocalDate.now())
                    .build(), bearerHeaders(userJwt)),
                ActivityResponse.class
            );
            assertThat(logRes.getStatusCode()).isEqualTo(HttpStatus.CREATED);
            Long activityId = logRes.getBody().getId();
            assertThat(logRes.getBody().getEmissionKgCo2e()).isEqualByComparingTo("1.0000");

            // Update factor to 0.250000
            createReq.setFactorKgCo2e(new BigDecimal("0.250000"));
            ResponseEntity<AdminEmissionFactorResponse> updateRes = restTemplate.exchange(
                "/api/admin/emission-factors/" + factorId,
                HttpMethod.PUT,
                new HttpEntity<>(createReq, bearerHeaders(adminJwt)),
                AdminEmissionFactorResponse.class
            );
            assertThat(updateRes.getStatusCode()).isEqualTo(HttpStatus.OK);
            assertThat(updateRes.getBody().getMessage()).contains("snapshot");

            // Existing log still has 1.0000 kg CO2e
            ResponseEntity<ActivityResponse> fetchedLog = restTemplate.exchange(
                "/api/activities/" + activityId,
                HttpMethod.GET,
                new HttpEntity<>(bearerHeaders(userJwt)),
                ActivityResponse.class
            );
            assertThat(fetchedLog.getBody().getEmissionKgCo2e()).isEqualByComparingTo("1.0000");

            // Overview matches raw SQL SUM and COUNT
            ResponseEntity<AdminOverviewResponse> overviewRes = restTemplate.exchange(
                "/api/admin/overview",
                HttpMethod.GET,
                new HttpEntity<>(bearerHeaders(adminJwt)),
                AdminOverviewResponse.class
            );
            assertThat(overviewRes.getStatusCode()).isEqualTo(HttpStatus.OK);
            AdminOverviewResponse overview = overviewRes.getBody();

            Long sqlUserCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM users WHERE role = 'USER'", Long.class
            );
            Long sqlActivityCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM activity_logs", Long.class
            );
            BigDecimal sqlSumCo2 = jdbcTemplate.queryForObject(
                "SELECT COALESCE(SUM(emission_kg_co2e), 0) FROM activity_logs", BigDecimal.class
            );

            assertThat(overview.getTotalUsers()).isEqualTo(sqlUserCount);
            assertThat(overview.getTotalActivities()).isEqualTo(sqlActivityCount);
            assertThat(overview.getTotalKgCo2e()).isEqualByComparingTo(sqlSumCo2);
        } finally {
            activityLogRepository.deleteAll();
            emissionFactorRepository.deleteById(factorId);
        }
    }

    @Test
    @DisplayName("V7 migration enriches existing modes, preserves codes, and exposes active grouped modes in sortOrder")
    void v7ModesSeededAndOrdered() {
        assertThat(emissionFactorRepository.count()).isGreaterThanOrEqualTo(69);

        var twoWheeler = emissionFactorRepository.findAll().stream()
            .filter(f -> f.getActivityType().equals("TWO_WHEELER_PETROL"))
            .findFirst()
            .orElseThrow();
        assertThat(twoWheeler.getDisplayName()).isEqualTo("Motorcycle or scooter (petrol)");
        assertThat(twoWheeler.getModeGroup()).isEqualTo("Two-wheeler");

        var walking = emissionFactorRepository.findAll().stream()
            .filter(f -> f.getActivityType().equals("WALKING"))
            .findFirst()
            .orElseThrow();
        assertThat(walking.isVerified()).isFalse();
        assertThat(walking.isActive()).isFalse();

        var rice = emissionFactorRepository.findByActivityTypeAndUnitAndActiveTrue("RICE", "kg").orElseThrow();
        assertThat(rice.getModeGroup()).isEqualTo("Staples and produce");
        assertThat(rice.getFactorKgCo2e()).isEqualByComparingTo("4.450000");

        var orderedElectricity = emissionFactorRepository
            .findByCategoryAndActiveTrueOrderBySortOrderAscDisplayNameAsc(ActivityCategory.ELECTRICITY);
        assertThat(orderedElectricity).extracting("activityType")
            .containsExactly("ELECTRICITY_GRID", "ELECTRICITY_SOLAR", "DIESEL_GENERATOR", "LPG_CYLINDER");
    }
}

