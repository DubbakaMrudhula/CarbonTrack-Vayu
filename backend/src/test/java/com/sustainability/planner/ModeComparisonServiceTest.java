package com.sustainability.planner;

import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.emission.entity.EmissionFactor;
import com.sustainability.emission.repository.EmissionFactorRepository;
import com.sustainability.planner.dto.ModeComparisonResponse;
import com.sustainability.planner.service.ModeComparisonService;
import com.sustainability.planner.service.TransportFactorHelper;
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
class ModeComparisonServiceTest {

    @Mock
    private EmissionFactorRepository emissionFactorRepository;

    private ModeComparisonService service;

    @BeforeEach
    void setUp() {
        service = new ModeComparisonService(new TransportFactorHelper(emissionFactorRepository));
    }

    private EmissionFactor factor(String type, String name, String unit, String kg, boolean active, boolean verified) {
        return EmissionFactor.builder()
            .category(ActivityCategory.TRANSPORTATION)
            .activityType(type)
            .displayName(name)
            .modeGroup("Road")
            .unit(unit)
            .factorKgCo2e(new BigDecimal(kg))
            .maxQuantity(new BigDecimal("10000"))
            .active(active)
            .verified(verified)
            .sourceName("DEFRA")
            .sourceYear("2024")
            .build();
    }

    @Test
    void comparesActiveVerifiedDistanceFactorsSortedLowestFirst() {
        when(emissionFactorRepository.findByCategoryAndActiveTrueOrderBySortOrderAscDisplayNameAsc(ActivityCategory.TRANSPORTATION))
            .thenReturn(List.of(
                factor("CAR_PETROL", "Petrol car", "km", "0.170000", true, true),
                factor("METRO", "Metro rail", "passenger-km", "0.030000", true, true),
                factor("UNVERIFIED_MODE", "Unverified mode", "km", "0.010000", true, false),
                factor("FUEL_LITRE", "Petrol fuel", "litre", "2.310000", true, true)
            ));

        ModeComparisonResponse res = service.compare(new BigDecimal("10"), "km");

        assertNull(res.message());
        assertEquals(2, res.rows().size());
        assertEquals("METRO", res.rows().get(0).activityType());
        assertEquals(new BigDecimal("0.3000"), res.rows().get(0).emissionKgCo2e());
        assertEquals(new BigDecimal("0.0000"), res.rows().get(0).differenceFromLowestKg());
        assertEquals("CAR_PETROL", res.rows().get(1).activityType());
        assertEquals(new BigDecimal("1.7000"), res.rows().get(1).emissionKgCo2e());
        assertEquals(new BigDecimal("1.4000"), res.rows().get(1).differenceFromLowestKg());
    }

    @Test
    void returnsMessageWhenFewerThanTwoEligibleFactors() {
        when(emissionFactorRepository.findByCategoryAndActiveTrueOrderBySortOrderAscDisplayNameAsc(ActivityCategory.TRANSPORTATION))
            .thenReturn(List.of(factor("CAR_PETROL", "Petrol car", "km", "0.170000", true, true)));

        ModeComparisonResponse res = service.compare(new BigDecimal("10"), "km");

        assertTrue(res.rows().isEmpty());
        assertEquals("Not enough verified transport factors to compare yet.", res.message());
    }

    @Test
    void rejectsInvalidDistanceOrUnit() {
        assertThrows(IllegalArgumentException.class, () -> service.compare(BigDecimal.ZERO, "km"));
        assertThrows(IllegalArgumentException.class, () -> service.compare(new BigDecimal("20001"), "km"));
        assertThrows(IllegalArgumentException.class, () -> service.compare(new BigDecimal("10.123"), "km"));
        assertThrows(IllegalArgumentException.class, () -> service.compare(new BigDecimal("10"), "miles"));
    }

    @Test
    void comparesFoodAndElectricityCategoriesByUnit() {
        EmissionFactor grid = EmissionFactor.builder()
            .category(ActivityCategory.ELECTRICITY).activityType("ELECTRICITY_GRID").displayName("Grid Electricity")
            .unit("kWh").factorKgCo2e(new BigDecimal("0.716000")).active(true).verified(true).build();
        EmissionFactor solar = EmissionFactor.builder()
            .category(ActivityCategory.ELECTRICITY).activityType("ELECTRICITY_SOLAR").displayName("Solar Electricity")
            .unit("kWh").factorKgCo2e(new BigDecimal("0.000000")).active(true).verified(true).build();
        when(emissionFactorRepository.findByCategoryAndActiveTrueOrderBySortOrderAscDisplayNameAsc(ActivityCategory.ELECTRICITY))
            .thenReturn(List.of(grid, solar));

        ModeComparisonResponse elec = service.compare(ActivityCategory.ELECTRICITY, new BigDecimal("100"), "kWh");
        assertEquals(ActivityCategory.ELECTRICITY, elec.category());
        assertEquals(2, elec.rows().size());
        assertEquals("ELECTRICITY_SOLAR", elec.rows().get(0).activityType());
        assertEquals(new BigDecimal("71.6000"), elec.rows().get(1).differenceFromLowestKg());

        EmissionFactor tofu = EmissionFactor.builder()
            .category(ActivityCategory.FOOD).activityType("TOFU").displayName("Tofu")
            .unit("kg").factorKgCo2e(new BigDecimal("3.160000")).active(true).verified(true).build();
        EmissionFactor chicken = EmissionFactor.builder()
            .category(ActivityCategory.FOOD).activityType("CHICKEN_KG").displayName("Chicken")
            .unit("kg").factorKgCo2e(new BigDecimal("9.870000")).active(true).verified(true).build();
        when(emissionFactorRepository.findByCategoryAndActiveTrueOrderBySortOrderAscDisplayNameAsc(ActivityCategory.FOOD))
            .thenReturn(List.of(chicken, tofu));

        ModeComparisonResponse food = service.compare(ActivityCategory.FOOD, new BigDecimal("2"), "kg");
        assertEquals(ActivityCategory.FOOD, food.category());
        assertEquals("TOFU", food.rows().get(0).activityType());
        assertEquals(new BigDecimal("6.3200"), food.rows().get(0).emissionKgCo2e());
        assertEquals(new BigDecimal("19.7400"), food.rows().get(1).emissionKgCo2e());
    }
}
