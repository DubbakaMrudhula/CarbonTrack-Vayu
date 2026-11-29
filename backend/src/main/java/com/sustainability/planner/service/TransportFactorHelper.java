package com.sustainability.planner.service;

import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.emission.entity.EmissionFactor;
import com.sustainability.emission.repository.EmissionFactorRepository;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;

@Component
public class TransportFactorHelper {

    private static final Set<String> KNOWN_UNITS = Set.of(
        "km", "passenger-km", "pkm", "kwh", "litre", "kg", "scm", "serving", "cup", "piece", "inr", "usd"
    );

    private final EmissionFactorRepository emissionFactorRepository;

    public TransportFactorHelper(EmissionFactorRepository emissionFactorRepository) {
        this.emissionFactorRepository = emissionFactorRepository;
    }

    public List<EmissionFactor> findActiveVerifiedTransportFactors() {
        return findActiveVerifiedFactors(ActivityCategory.TRANSPORTATION);
    }

    public List<EmissionFactor> findActiveVerifiedFactors(ActivityCategory category) {
        List<EmissionFactor> raw = (category != null)
            ? emissionFactorRepository.findByCategoryAndActiveTrueOrderBySortOrderAscDisplayNameAsc(category)
            : emissionFactorRepository.findByActiveTrueOrderBySortOrderAscDisplayNameAsc();
        return raw.stream()
            .filter(f -> f.isActive() && f.isVerified() && f.getFactorKgCo2e() != null)
            .toList();
    }

    public Optional<EmissionFactor> findActiveVerifiedTransportFactor(String activityType) {
        return findActiveVerifiedFactor(ActivityCategory.TRANSPORTATION, activityType, null);
    }

    public Optional<EmissionFactor> findActiveVerifiedFactor(
        ActivityCategory category,
        String activityType,
        String unit
    ) {
        if (activityType == null || activityType.isBlank()) {
            return Optional.empty();
        }
        String normalizedType = activityType.trim();
        String normalizedUnit = (unit != null && !unit.isBlank()) ? unit.trim() : null;
        List<EmissionFactor> pool = findActiveVerifiedFactors(category);

        if (normalizedUnit != null) {
            Optional<EmissionFactor> exact = pool.stream()
                .filter(f -> normalizedType.equalsIgnoreCase(f.getActivityType())
                    && normalizedUnit.equalsIgnoreCase(f.getUnit()))
                .findFirst();
            if (exact.isPresent()) {
                return exact;
            }
        }
        return pool.stream()
            .filter(f -> normalizedType.equalsIgnoreCase(f.getActivityType()))
            .findFirst();
    }

    public String getDefaultUnit(ActivityCategory category) {
        if (category == null) return "km";
        return switch (category) {
            case TRANSPORTATION -> "km";
            case ELECTRICITY -> "kWh";
            case FOOD -> "kg";
            case SHOPPING -> "INR";
        };
    }

    public boolean isKnownUnit(String unit) {
        if (unit == null || unit.isBlank()) return false;
        return KNOWN_UNITS.contains(unit.trim().toLowerCase(Locale.ROOT));
    }

    public boolean isDistanceCompatibleUnit(String unit) {
        if (unit == null) return false;
        String u = unit.trim().toLowerCase(Locale.ROOT);
        return u.equals("km") || u.equals("passenger-km") || u.equals("pkm");
    }

    public boolean isCurrencyUnit(String unit) {
        if (unit == null) return false;
        String u = unit.trim().toLowerCase(Locale.ROOT);
        return u.equals("inr") || u.equals("usd");
    }

    public boolean isUnitMatchingForComparison(ActivityCategory category, String factorUnit, String requestedUnit) {
        if (factorUnit == null || requestedUnit == null) return false;
        if (category == ActivityCategory.TRANSPORTATION && isDistanceCompatibleUnit(requestedUnit)) {
            return isDistanceCompatibleUnit(factorUnit);
        }
        return factorUnit.trim().equalsIgnoreCase(requestedUnit.trim());
    }

    public boolean areUnitsCompatible(String unitA, String unitB) {
        if (unitA == null || unitB == null) return false;
        String a = unitA.trim().toLowerCase(Locale.ROOT);
        String b = unitB.trim().toLowerCase(Locale.ROOT);
        if (a.equals(b)) return true;
        return isDistanceCompatibleUnit(a) && isDistanceCompatibleUnit(b);
    }

    public String deriveBasisNote(EmissionFactor factor) {
        if (factor.getCategory() != ActivityCategory.TRANSPORTATION) {
            return null;
        }
        String type = factor.getActivityType() == null ? "" : factor.getActivityType().toUpperCase(Locale.ROOT);
        boolean isCarOrTaxi = type.startsWith("CAR_") || type.startsWith("CAB_");
        if (!isCarOrTaxi) {
            return null;
        }
        String combined = ((factor.getSourceName() != null ? factor.getSourceName() : "") + " "
            + (factor.getUnit() != null ? factor.getUnit() : "")).toLowerCase(Locale.ROOT);
        if (combined.contains("passenger-km") || combined.contains("per passenger")) {
            return "Source basis: per passenger.";
        }
        if (combined.contains("per vehicle") || combined.contains("vehicle-km")) {
            return "Source basis: per vehicle.";
        }
        return "Basis not recorded in the source";
    }
}
