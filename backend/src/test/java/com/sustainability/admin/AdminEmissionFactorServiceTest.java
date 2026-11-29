package com.sustainability.admin;

import com.sustainability.activity.repository.ActivityLogRepository;
import com.sustainability.admin.dto.AdminEmissionFactorRequest;
import com.sustainability.admin.dto.AdminEmissionFactorResponse;
import com.sustainability.admin.service.AdminAuditService;
import com.sustainability.admin.service.AdminEmissionFactorService;
import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.emission.entity.EmissionFactor;
import com.sustainability.emission.repository.EmissionFactorRepository;
import com.sustainability.exception.ConflictException;
import com.sustainability.exception.FieldValidationException;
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

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Collections;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
public class AdminEmissionFactorServiceTest {

    @Mock
    private EmissionFactorRepository emissionFactorRepository;

    @Mock
    private ActivityLogRepository activityLogRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private AdminAuditService adminAuditService;

    @InjectMocks
    private AdminEmissionFactorService service;

    private User adminUser;

    @BeforeEach
    void setUp() {
        adminUser = User.builder()
            .id(1L)
            .name("Vayu Admin")
            .email("admin@vayu.test")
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

    private AdminEmissionFactorRequest validRequest() {
        return AdminEmissionFactorRequest.builder()
            .category(ActivityCategory.TRANSPORTATION)
            .activityType("CAR_HYBRID")
            .displayName("Hybrid Car")
            .unit("km")
            .factorKgCo2e(new BigDecimal("0.120000"))
            .maxQuantity(new BigDecimal("5000.0000"))
            .sourceName("UK DESNZ GHG Conversion Factors")
            .sourceYear("2024")
            .sourceUrl("https://www.gov.uk/government/publications/greenhouse-gas-reporting-conversion-factors-2024")
            .verified(true)
            .active(true)
            .modeGroup("Car (own)")
            .sortOrder(4)
            .build();
    }

    @Test
    @DisplayName("Rejects negative factor, more than 6 decimals, and non-positive maxQuantity")
    void validatesNumericConstraints() {
        when(userRepository.findByEmail("admin@vayu.test")).thenReturn(Optional.of(adminUser));

        AdminEmissionFactorRequest req = validRequest();
        req.setFactorKgCo2e(new BigDecimal("-0.01"));
        req.setMaxQuantity(BigDecimal.ZERO);

        assertThatThrownBy(() -> service.createFactor(req))
            .isInstanceOf(FieldValidationException.class)
            .satisfies(ex -> {
                FieldValidationException fve = (FieldValidationException) ex;
                assertThat(fve.getFieldErrors()).extracting("field")
                    .containsExactlyInAnyOrder("factorKgCo2e", "maxQuantity");
            });

        AdminEmissionFactorRequest tooManyDecimals = validRequest();
        tooManyDecimals.setFactorKgCo2e(new BigDecimal("0.1234567"));

        assertThatThrownBy(() -> service.createFactor(tooManyDecimals))
            .isInstanceOf(FieldValidationException.class)
            .satisfies(ex -> {
                FieldValidationException fve = (FieldValidationException) ex;
                assertThat(fve.getFieldErrors()).extracting("field").contains("factorKgCo2e");
            });
    }

    @Test
    @DisplayName("Verified factor requires non-blank sourceName, sourceYear, and valid http/https sourceUrl")
    void verifiedRequiresValidSourceMetadata() {
        when(userRepository.findByEmail("admin@vayu.test")).thenReturn(Optional.of(adminUser));

        AdminEmissionFactorRequest req = validRequest();
        req.setSourceName("");
        req.setSourceYear("  ");
        req.setSourceUrl("ftp://invalid.example");
        req.setVerified(true);
        req.setActive(false);

        assertThatThrownBy(() -> service.createFactor(req))
            .isInstanceOf(FieldValidationException.class)
            .satisfies(ex -> {
                FieldValidationException fve = (FieldValidationException) ex;
                assertThat(fve.getFieldErrors()).extracting("field")
                    .containsExactlyInAnyOrder("sourceName", "sourceYear", "sourceUrl");
            });
    }

    @Test
    @DisplayName("Active factor requires verified=true")
    void activeRequiresVerified() {
        when(userRepository.findByEmail("admin@vayu.test")).thenReturn(Optional.of(adminUser));

        AdminEmissionFactorRequest req = validRequest();
        req.setVerified(false);
        req.setActive(true);

        assertThatThrownBy(() -> service.createFactor(req))
            .isInstanceOf(FieldValidationException.class)
            .satisfies(ex -> {
                FieldValidationException fve = (FieldValidationException) ex;
                assertThat(fve.getFieldErrors()).extracting("field").contains("active");
            });
    }

    @Test
    @DisplayName("Duplicate (activityType, unit) throws 409 ConflictException")
    void duplicateTypeAndUnitThrowsConflict() {
        when(userRepository.findByEmail("admin@vayu.test")).thenReturn(Optional.of(adminUser));
        when(emissionFactorRepository.existsByActivityTypeAndUnit("CAR_HYBRID", "km")).thenReturn(true);

        assertThatThrownBy(() -> service.createFactor(validRequest()))
            .isInstanceOf(ConflictException.class)
            .hasMessageContaining("already exists");
    }

    @Test
    @DisplayName("Category, activityType, and unit are immutable once referenced by activity logs (409)")
    void immutableFieldsWhenInUse() {
        when(userRepository.findByEmail("admin@vayu.test")).thenReturn(Optional.of(adminUser));

        EmissionFactor existing = EmissionFactor.builder()
            .id(10L)
            .category(ActivityCategory.TRANSPORTATION)
            .activityType("CAR_PETROL")
            .displayName("Petrol Car")
            .unit("km")
            .factorKgCo2e(new BigDecimal("0.170480"))
            .maxQuantity(new BigDecimal("5000.0000"))
            .sourceName("UK DESNZ")
            .sourceYear("2023")
            .sourceUrl("https://www.gov.uk")
            .verified(true)
            .active(true)
            .build();

        when(emissionFactorRepository.findById(10L)).thenReturn(Optional.of(existing));
        when(activityLogRepository.existsByEmissionFactorId(10L)).thenReturn(true);

        AdminEmissionFactorRequest req = validRequest();
        req.setCategory(ActivityCategory.ELECTRICITY);
        req.setActivityType("CAR_DIESEL");
        req.setUnit("litre");

        assertThatThrownBy(() -> service.updateFactor(10L, req))
            .isInstanceOf(ConflictException.class)
            .satisfies(ex -> {
                ConflictException ce = (ConflictException) ex;
                assertThat(ce.getFieldErrors()).extracting("field")
                    .containsExactlyInAnyOrder("category", "activityType", "unit");
            });
    }

    @Test
    @DisplayName("Updating factor records field changes as old to new in audit log and returns snapshot notice")
    void updateFactorRecordsChangesAndReturnsSnapshotMessage() {
        when(userRepository.findByEmail("admin@vayu.test")).thenReturn(Optional.of(adminUser));

        EmissionFactor existing = EmissionFactor.builder()
            .id(10L)
            .category(ActivityCategory.TRANSPORTATION)
            .activityType("CAR_HYBRID")
            .displayName("Hybrid Car")
            .unit("km")
            .factorKgCo2e(new BigDecimal("0.000000"))
            .maxQuantity(new BigDecimal("5000.0000"))
            .sourceName("")
            .sourceYear("")
            .sourceUrl("")
            .verified(false)
            .active(false)
            .build();

        when(emissionFactorRepository.findById(10L)).thenReturn(Optional.of(existing));
        when(activityLogRepository.existsByEmissionFactorId(10L)).thenReturn(true);
        when(emissionFactorRepository.existsByActivityTypeAndUnitAndIdNot("CAR_HYBRID", "km", 10L)).thenReturn(false);
        when(emissionFactorRepository.saveAndFlush(any(EmissionFactor.class))).thenAnswer(inv -> inv.getArgument(0));

        AdminEmissionFactorRequest req = validRequest();
        AdminEmissionFactorResponse response = service.updateFactor(10L, req);

        assertThat(response.getMessage()).contains("snapshot");
        assertThat(response.isInUse()).isTrue();
        assertThat(response.isVerified()).isTrue();
        assertThat(response.isActive()).isTrue();
        assertThat(response.getModeGroup()).isEqualTo("Car (own)");
        assertThat(response.getSortOrder()).isEqualTo(4);

        verify(adminAuditService).recordAction(
            eq(adminUser),
            eq(AdminAuditService.ACTION_FACTOR_UPDATED),
            eq("EMISSION_FACTOR"),
            eq(10L),
            contains("factorKgCo2e: 0.000000 to 0.120000")
        );
    }

    @Test
    @DisplayName("Rejects blank modeGroup and negative sortOrder")
    void validatesModeGroupAndSortOrder() {
        when(userRepository.findByEmail("admin@vayu.test")).thenReturn(Optional.of(adminUser));

        AdminEmissionFactorRequest req = validRequest();
        req.setModeGroup("   ");
        req.setSortOrder(-1);

        assertThatThrownBy(() -> service.createFactor(req))
            .isInstanceOf(FieldValidationException.class)
            .satisfies(ex -> {
                FieldValidationException fve = (FieldValidationException) ex;
                assertThat(fve.getFieldErrors()).extracting("field")
                    .containsExactlyInAnyOrder("modeGroup", "sortOrder");
            });
    }
}

