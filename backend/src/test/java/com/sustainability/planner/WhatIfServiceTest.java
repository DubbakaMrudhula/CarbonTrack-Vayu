package com.sustainability.planner;

import com.sustainability.analytics.repository.AnalyticsRepository;
import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.emission.entity.EmissionFactor;
import com.sustainability.emission.repository.EmissionFactorRepository;
import com.sustainability.planner.dto.WhatIfRequest;
import com.sustainability.planner.dto.WhatIfResponse;
import com.sustainability.planner.service.TransportFactorHelper;
import com.sustainability.planner.service.WhatIfService;
import com.sustainability.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class WhatIfServiceTest {

    @Mock
    private EmissionFactorRepository emissionFactorRepository;
    @Mock
    private AnalyticsRepository analyticsRepository;
    @Mock
    private UserRepository userRepository;

    private WhatIfService service;

    @BeforeEach
    void setUp() {
        service = new WhatIfService(
            new TransportFactorHelper(emissionFactorRepository),
            analyticsRepository,
            userRepository
        );
    }

    private EmissionFactor factor(String type, String name, String unit, String kg) {
        return EmissionFactor.builder()
            .category(ActivityCategory.TRANSPORTATION)
            .activityType(type)
            .displayName(name)
            .unit(unit)
            .factorKgCo2e(new BigDecimal(kg))
            .active(true)
            .verified(true)
            .sourceName("DEFRA")
            .sourceYear("2024")
            .build();
    }

    @Test
    void computesNegativeSavingWhenAlternativeEmitsMore() {
        when(emissionFactorRepository.findByActiveTrueOrderBySortOrderAscDisplayNameAsc())
            .thenReturn(List.of(
                factor("METRO", "Metro", "passenger-km", "0.030000"),
                factor("CAR_PETROL", "Petrol car", "km", "0.200000")
            ));
        when(emissionFactorRepository.findByCategoryAndActiveTrueOrderBySortOrderAscDisplayNameAsc(ActivityCategory.TRANSPORTATION))
            .thenReturn(List.of(
                factor("METRO", "Metro", "passenger-km", "0.030000"),
                factor("CAR_PETROL", "Petrol car", "km", "0.200000")
            ));

        WhatIfResponse res = service.simulate(new WhatIfRequest(
            "METRO", "CAR_PETROL", new BigDecimal("10"), 5, 4
        ));

        assertEquals(new BigDecimal("6.0000"), res.baselineKg());
        assertEquals(new BigDecimal("40.0000"), res.alternativeKg());
        assertTrue(res.savingKg().compareTo(BigDecimal.ZERO) < 0);
        assertEquals(new BigDecimal("-34.0000"), res.savingKg());
    }

    @Test
    void returnsNullSavingPercentWhenBaselineIsZero() {
        when(emissionFactorRepository.findByActiveTrueOrderBySortOrderAscDisplayNameAsc())
            .thenReturn(List.of(
                factor("CYCLING", "Cycling", "km", "0.000000"),
                factor("BUS", "Bus", "passenger-km", "0.080000")
            ));
        when(emissionFactorRepository.findByCategoryAndActiveTrueOrderBySortOrderAscDisplayNameAsc(ActivityCategory.TRANSPORTATION))
            .thenReturn(List.of(
                factor("CYCLING", "Cycling", "km", "0.000000"),
                factor("BUS", "Bus", "passenger-km", "0.080000")
            ));

        WhatIfResponse res = service.simulate(new WhatIfRequest(
            "CYCLING", "BUS", new BigDecimal("5"), 2, 2
        ));

        assertEquals(new BigDecimal("0.0000"), res.baselineKg());
        assertNull(res.savingPercent());
    }

    @Test
    void rejectsIncompatibleUnits() {
        when(emissionFactorRepository.findByActiveTrueOrderBySortOrderAscDisplayNameAsc())
            .thenReturn(List.of(
                factor("CAR_PETROL", "Petrol car", "km", "0.170000"),
                factor("FUEL_LITRE", "Fuel", "litre", "2.310000")
            ));
        when(emissionFactorRepository.findByCategoryAndActiveTrueOrderBySortOrderAscDisplayNameAsc(ActivityCategory.TRANSPORTATION))
            .thenReturn(List.of(
                factor("CAR_PETROL", "Petrol car", "km", "0.170000"),
                factor("FUEL_LITRE", "Fuel", "litre", "2.310000")
            ));

        assertThrows(IllegalArgumentException.class, () -> service.simulate(
            new WhatIfRequest("CAR_PETROL", "FUEL_LITRE", new BigDecimal("10"), 3, 4)
        ));
    }

    @Test
    void simulatesFoodAndElectricitySwitches() {
        EmissionFactor grid = EmissionFactor.builder()
            .category(ActivityCategory.ELECTRICITY).activityType("ELECTRICITY_GRID").displayName("Grid")
            .unit("kWh").factorKgCo2e(new BigDecimal("0.716000")).active(true).verified(true).build();
        EmissionFactor solar = EmissionFactor.builder()
            .category(ActivityCategory.ELECTRICITY).activityType("ELECTRICITY_SOLAR").displayName("Solar")
            .unit("kWh").factorKgCo2e(new BigDecimal("0.000000")).active(true).verified(true).build();
        when(emissionFactorRepository.findByCategoryAndActiveTrueOrderBySortOrderAscDisplayNameAsc(ActivityCategory.ELECTRICITY))
            .thenReturn(List.of(grid, solar));

        WhatIfResponse res = service.simulate(new WhatIfRequest(
            ActivityCategory.ELECTRICITY, "ELECTRICITY_GRID", "ELECTRICITY_SOLAR", "kWh",
            new BigDecimal("50"), 1, 4
        ));

        assertEquals(new BigDecimal("143.2000"), res.baselineKg());
        assertEquals(new BigDecimal("0.0000"), res.alternativeKg());
        assertEquals(new BigDecimal("143.2000"), res.savingKg());
        assertEquals(new BigDecimal("100.00"), res.savingPercent());
    }
}
