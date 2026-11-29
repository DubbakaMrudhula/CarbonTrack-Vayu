package com.sustainability.planner.service;

import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.emission.entity.EmissionFactor;
import com.sustainability.planner.dto.ModeComparisonResponse;
import com.sustainability.planner.dto.ModeComparisonRowDto;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;

@Service
@Transactional(readOnly = true)
public class ModeComparisonService {

    private static final BigDecimal MAX_PHYSICAL_QTY = new BigDecimal("20000");
    private static final BigDecimal MAX_CURRENCY_QTY = new BigDecimal("1000000");

    public static final List<String> ASSUMPTIONS = List.of(
        "Distance is the same for every mode.",
        "One traveller.",
        "Factors in passenger-km and km are treated as equal for one traveller."
    );

    private final TransportFactorHelper helper;

    public ModeComparisonService(TransportFactorHelper helper) {
        this.helper = helper;
    }

    public ModeComparisonResponse compare(BigDecimal distance, String unit) {
        return compare(ActivityCategory.TRANSPORTATION, distance, unit);
    }

    public ModeComparisonResponse compare(ActivityCategory category, BigDecimal quantity, String unit) {
        ActivityCategory resolvedCategory = (category != null) ? category : ActivityCategory.TRANSPORTATION;
        String resolvedUnit = (unit == null || unit.isBlank())
            ? helper.getDefaultUnit(resolvedCategory)
            : unit.trim();

        if (resolvedCategory == ActivityCategory.TRANSPORTATION && !helper.isDistanceCompatibleUnit(resolvedUnit)) {
            throw new IllegalArgumentException("Unit must be km for transportation comparisons.");
        }
        if (!helper.isKnownUnit(resolvedUnit)) {
            throw new IllegalArgumentException("Unsupported unit: " + resolvedUnit);
        }

        BigDecimal maxAllowed = helper.isCurrencyUnit(resolvedUnit) ? MAX_CURRENCY_QTY : MAX_PHYSICAL_QTY;
        if (quantity == null || quantity.compareTo(BigDecimal.ZERO) <= 0 || quantity.compareTo(maxAllowed) > 0) {
            throw new IllegalArgumentException(
                "Quantity must be greater than 0 and at most " + maxAllowed.toPlainString() + " " + resolvedUnit + "."
            );
        }
        if (quantity.stripTrailingZeros().scale() > 2) {
            throw new IllegalArgumentException("Quantity can have at most 2 decimal places.");
        }

        List<String> assumptions = assumptionsFor(resolvedCategory);
        List<EmissionFactor> eligible = helper.findActiveVerifiedFactors(resolvedCategory).stream()
            .filter(f -> helper.isUnitMatchingForComparison(resolvedCategory, f.getUnit(), resolvedUnit))
            .toList();

        if (eligible.size() < 2) {
            String msg = resolvedCategory == ActivityCategory.TRANSPORTATION
                ? "Not enough verified transport factors to compare yet."
                : "Not enough verified " + categoryLabel(resolvedCategory) + " factors in " + resolvedUnit + " to compare yet.";
            return new ModeComparisonResponse(
                resolvedCategory,
                quantity,
                resolvedUnit,
                Collections.emptyList(),
                assumptions,
                msg
            );
        }

        record Computed(EmissionFactor factor, BigDecimal emission) {}
        List<Computed> computed = eligible.stream()
            .map(f -> new Computed(f, quantity.multiply(f.getFactorKgCo2e()).setScale(4, RoundingMode.HALF_UP)))
            .sorted(Comparator.comparing(Computed::emission).thenComparing(c -> c.factor().getDisplayName()))
            .toList();

        BigDecimal lowest = computed.get(0).emission();
        List<ModeComparisonRowDto> rows = new ArrayList<>(computed.size());
        for (Computed c : computed) {
            EmissionFactor f = c.factor();
            BigDecimal diff = c.emission().subtract(lowest).setScale(4, RoundingMode.HALF_UP);
            rows.add(new ModeComparisonRowDto(
                f.getActivityType(),
                f.getDisplayName(),
                f.getDisplayNameHi(),
                f.getDisplayNameTe(),
                f.getModeGroup(),
                f.getUnit(),
                f.getFactorKgCo2e(),
                c.emission(),
                diff,
                f.getSourceName(),
                f.getSourceYear(),
                f.getSourceUrl(),
                helper.deriveBasisNote(f)
            ));
        }

        return new ModeComparisonResponse(resolvedCategory, quantity, resolvedUnit, rows, assumptions, null);
    }

    private List<String> assumptionsFor(ActivityCategory category) {
        return switch (category) {
            case TRANSPORTATION -> ASSUMPTIONS;
            case ELECTRICITY -> List.of(
                "Energy quantity is the same for every option.",
                "Only active, verified factors with the selected unit are compared.",
                "Estimates use the emission factors in this app."
            );
            case FOOD -> List.of(
                "Food quantity is the same for every item.",
                "Only active, verified factors with the selected unit are compared.",
                "Estimates use the emission factors in this app."
            );
            case SHOPPING -> List.of(
                "Spend amount is the same for every shopping category.",
                "Only active, verified factors in the selected currency are compared.",
                "Estimates use the emission factors in this app."
            );
        };
    }

    private String categoryLabel(ActivityCategory category) {
        return switch (category) {
            case TRANSPORTATION -> "transport";
            case ELECTRICITY -> "electricity and energy";
            case FOOD -> "food";
            case SHOPPING -> "shopping";
        };
    }
}
