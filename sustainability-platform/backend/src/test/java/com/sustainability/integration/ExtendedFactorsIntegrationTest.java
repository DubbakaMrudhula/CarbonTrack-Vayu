package com.sustainability.integration;

import com.sustainability.activity.dto.ActivityRequest;
import com.sustainability.activity.dto.ActivityResponse;
import com.sustainability.activity.service.ActivityService;
import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.emission.entity.EmissionFactor;
import com.sustainability.emission.repository.EmissionFactorRepository;
import com.sustainability.user.entity.Role;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@Testcontainers
@ActiveProfiles("test")
public class ExtendedFactorsIntegrationTest {

    @Container
    @SuppressWarnings("resource")
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine")
        .withDatabaseName("vayu_test")
        .withUsername("vayu_test")
        .withPassword("vayu_test");

    @DynamicPropertySource
    static void configureProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
    }

    @Autowired
    private EmissionFactorRepository emissionFactorRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ActivityService activityService;

    @Test
    @DisplayName("Context loads, Flyway applies V1 to V8 cleanly, and factor count reaches 171")
    void flywayAppliesV1ThroughV8Cleanly() {
        assertThat(postgres.isRunning()).isTrue();
        long count = emissionFactorRepository.count();
        // 22 (V3) + 47 (V7) + 102 (V8) = 171
        assertThat(count).isEqualTo(171);

        Optional<EmissionFactor> potatoes = emissionFactorRepository.findByActivityTypeAndUnit("POTATOES", "kg");
        assertThat(potatoes).isPresent();
        assertThat(potatoes.get().isActive()).isTrue();
        assertThat(potatoes.get().getFactorKgCo2e()).isEqualByComparingTo(new BigDecimal("0.460000"));

        Optional<EmissionFactor> mobileInr = emissionFactorRepository.findByActivityTypeAndUnit("SHOPPING_MOBILE_PHONES", "INR");
        assertThat(mobileInr).isPresent();
        assertThat(mobileInr.get().isActive()).isFalse(); // Seeded inactive pending admin verification
    }

    @Test
    @DisplayName("Shopping types have both INR and USD currency rows")
    void shoppingTypesHaveBothCurrencyRows() {
        List<EmissionFactor> phoneRows = emissionFactorRepository.findAll().stream()
            .filter(f -> "SHOPPING_MOBILE_PHONES".equals(f.getActivityType()))
            .toList();

        assertThat(phoneRows).hasSize(2);
        List<String> units = phoneRows.stream().map(EmissionFactor::getUnit).toList();
        assertThat(units).containsExactlyInAnyOrder("INR", "USD");
    }

    @Test
    @DisplayName("Every verified factor has non-empty citation and source URL starting with http")
    void verifiedFactorsHavePublishedCitations() {
        List<EmissionFactor> verifiedFactors = emissionFactorRepository.findAll().stream()
            .filter(EmissionFactor::isVerified)
            .toList();

        assertThat(verifiedFactors).isNotEmpty();
        for (EmissionFactor factor : verifiedFactors) {
            assertThat(factor.getSourceName()).isNotBlank();
            assertThat(factor.getSourceYear()).isNotBlank();
            assertThat(factor.getSourceUrl()).startsWith("http");
        }
    }

    @Test
    @DisplayName("Active factor queries return rows in expected sort order within mode group")
    void activeFactorsReturnedInSortOrder() {
        List<EmissionFactor> activeFood = emissionFactorRepository.findByCategoryAndActiveTrueOrderBySortOrderAscDisplayNameAsc(
            ActivityCategory.FOOD
        );

        assertThat(activeFood).isNotEmpty();
        String currentGroup = null;
        Integer lastSortOrder = null;
        for (EmissionFactor factor : activeFood) {
            if (!factor.getModeGroup().equals(currentGroup)) {
                currentGroup = factor.getModeGroup();
                lastSortOrder = factor.getSortOrder();
            } else {
                assertThat(factor.getSortOrder()).isGreaterThanOrEqualTo(lastSortOrder);
                lastSortOrder = factor.getSortOrder();
            }
        }
    }

    @Test
    @DisplayName("Logs activity with new food type POTATOES and verifies accurate footprint calculation")
    void logActivityWithNewFoodType() {
        User testUser = userRepository.save(
            User.builder()
                .name("Integration Food User")
                .email("food.test." + System.currentTimeMillis() + "@vayu.test")
                .passwordHash("$2a$10$abcdefghijklmnopqrstuv")
                .role(Role.USER)
                .enabled(true)
                .termsAcceptedAt(Instant.now())
                .build()
        );

        SecurityContextHolder.getContext().setAuthentication(
            new UsernamePasswordAuthenticationToken(testUser.getEmail(), null, List.of())
        );

        ActivityRequest request = ActivityRequest.builder()
            .category(ActivityCategory.FOOD)
            .activityType("POTATOES")
            .quantity(new BigDecimal("5.0000"))
            .unit("kg")
            .logDate(LocalDate.now())
            .notes("Bought fresh potatoes")
            .build();

        ActivityResponse response = activityService.createActivity(request);

        assertThat(response.getId()).isNotNull();
        assertThat(response.getActivityType()).isEqualTo("POTATOES");
        assertThat(response.getQuantity()).isEqualByComparingTo(new BigDecimal("5.0000"));
        // 5 kg * 0.460000 kg CO2e/kg = 2.300000 kg CO2e
        assertThat(response.getEmissionKgCo2e()).isEqualByComparingTo(new BigDecimal("2.300000"));
    }

    @Test
    @DisplayName("Activates a TODO shopping type and logs shopping activity verifying calculation")
    void activateShoppingTypeAndLogActivity() {
        User testUser = userRepository.save(
            User.builder()
                .name("Integration Shopping User")
                .email("shop.test." + System.currentTimeMillis() + "@vayu.test")
                .passwordHash("$2a$10$abcdefghijklmnopqrstuv")
                .role(Role.USER)
                .enabled(true)
                .termsAcceptedAt(Instant.now())
                .build()
        );

        SecurityContextHolder.getContext().setAuthentication(
            new UsernamePasswordAuthenticationToken(testUser.getEmail(), null, List.of())
        );

        // Activate SHOPPING_MOBILE_PHONES for INR
        EmissionFactor factor = emissionFactorRepository.findByActivityTypeAndUnit("SHOPPING_MOBILE_PHONES", "INR")
            .orElseThrow();
        factor.setFactorKgCo2e(new BigDecimal("0.000125"));
        factor.setVerified(true);
        factor.setActive(true);
        factor.setSourceName("EPA USEEIO v1.3 NAICS 334220");
        factor.setSourceYear("2024");
        factor.setSourceUrl("https://www.epa.gov");
        emissionFactorRepository.saveAndFlush(factor);

        ActivityRequest request = ActivityRequest.builder()
            .category(ActivityCategory.SHOPPING)
            .activityType("SHOPPING_MOBILE_PHONES")
            .quantity(new BigDecimal("10000.0000"))
            .unit("INR")
            .logDate(LocalDate.now())
            .notes("Bought new smartphone")
            .build();

        ActivityResponse response = activityService.createActivity(request);

        assertThat(response.getId()).isNotNull();
        assertThat(response.getActivityType()).isEqualTo("SHOPPING_MOBILE_PHONES");
        // 10000 * 0.000125 = 1.250000 kg CO2e
        assertThat(response.getEmissionKgCo2e()).isEqualByComparingTo(new BigDecimal("1.250000"));
    }
}
