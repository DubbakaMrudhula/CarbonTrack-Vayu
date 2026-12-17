package com.sustainability.wrapped.service;

import com.sustainability.config.AppProperties;
import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.wrapped.dto.WrappedResponse.PersonaDto;
import com.sustainability.wrapped.dto.WrappedResponse.ReasonFactDto;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/**
 * Pure rule-based persona classifier for Vayu Wrapped.
 */
public class PersonaCalculator {

    private static final Set<String> ROAD_GROUPS = Set.of("car (own)", "cab or taxi");
    private static final Set<String> TRANSIT_GROUPS = Set.of("bus", "rail and metro");
    private static final Set<String> AIR_GROUPS = Set.of("air");
    private static final Set<String> VEG_MEAL_TYPES = Set.of(
        "MEAL_VEGAN",
        "MEAL_VEGETARIAN",
        "MEAL_VEG_THALI",
        "MEAL_IDLI_DOSA",
        "MEAL_BIRYANI_VEG",
        "MEAL_JAIN",
        "MEAL_SANDWICH_BURGER_VEG",
        "MEAL_RESTAURANT_VEG",
        "MEAL_UPMA_POHA",
        "MEAL_PARATHA",
        "MEAL_SAMOSA_SNACK"
    );

    public record WrappedEntry(
        ActivityCategory category,
        String activityType,
        String modeGroup,
        BigDecimal emissionKg
    ) {}

    public Optional<PersonaDto> calculate(
        List<WrappedEntry> entries,
        int daysLogged,
        int daysInPeriod,
        AppProperties.Wrapped cfg
    ) {
        if (daysLogged < cfg.getMinDays()) {
            return Optional.empty();
        }

        BigDecimal totalKg = BigDecimal.ZERO;
        BigDecimal transportKg = BigDecimal.ZERO;
        BigDecimal airKg = BigDecimal.ZERO;
        BigDecimal roadKg = BigDecimal.ZERO;
        BigDecimal electricityKg = BigDecimal.ZERO;
        int transportEntries = 0;
        int transitEntries = 0;
        int mealEntries = 0;
        int vegMealEntries = 0;
        java.util.EnumSet<ActivityCategory> categoriesSeen = java.util.EnumSet.noneOf(ActivityCategory.class);

        for (WrappedEntry e : entries) {
            BigDecimal kg = e.emissionKg() != null ? e.emissionKg() : BigDecimal.ZERO;
            totalKg = totalKg.add(kg);
            if (e.category() != null) {
                categoriesSeen.add(e.category());
            }
            String normGroup = e.modeGroup() != null ? e.modeGroup().trim().toLowerCase(Locale.ROOT) : "";
            String upperType = e.activityType() != null ? e.activityType().trim().toUpperCase(Locale.ROOT) : "";

            if (e.category() == ActivityCategory.TRANSPORTATION) {
                transportKg = transportKg.add(kg);
                transportEntries++;
                if (AIR_GROUPS.contains(normGroup)) {
                    airKg = airKg.add(kg);
                }
                if (ROAD_GROUPS.contains(normGroup)) {
                    roadKg = roadKg.add(kg);
                }
                if (TRANSIT_GROUPS.contains(normGroup)) {
                    transitEntries++;
                }
            } else if (e.category() == ActivityCategory.ELECTRICITY) {
                electricityKg = electricityKg.add(kg);
            } else if (e.category() == ActivityCategory.FOOD && isMealEntry(upperType, normGroup)) {
                mealEntries++;
                if (VEG_MEAL_TYPES.contains(upperType)) {
                    vegMealEntries++;
                }
            }
        }

        // 1. FREQUENT_FLYER
        if (transportKg.compareTo(BigDecimal.ZERO) > 0 && totalKg.compareTo(BigDecimal.ZERO) > 0) {
            double airRatio = airKg.divide(transportKg, 6, RoundingMode.HALF_UP).doubleValue();
            double transportRatio = transportKg.divide(totalKg, 6, RoundingMode.HALF_UP).doubleValue();
            if (airRatio >= cfg.getFrequentFlyerAirRatio() && transportRatio >= cfg.getFrequentFlyerTransportRatio()) {
                return Optional.of(new PersonaDto("FREQUENT_FLYER", List.of(
                    new ReasonFactDto("AIR_SHARE_OF_TRANSPORT", Map.of(
                        "pct", pctInt(airRatio),
                        "airKg", round2(airKg),
                        "transportKg", round2(transportKg)
                    )),
                    new ReasonFactDto("TRANSPORT_SHARE_OF_TOTAL", Map.of(
                        "pct", pctInt(transportRatio),
                        "transportKg", round2(transportKg),
                        "totalKg", round2(totalKg)
                    ))
                )));
            }
        }

        // 2. ROAD_WARRIOR
        if (transportKg.compareTo(BigDecimal.ZERO) > 0) {
            double roadRatio = roadKg.divide(transportKg, 6, RoundingMode.HALF_UP).doubleValue();
            if (roadRatio >= cfg.getRoadWarriorRatio()) {
                return Optional.of(new PersonaDto("ROAD_WARRIOR", List.of(
                    new ReasonFactDto("ROAD_SHARE_OF_TRANSPORT", Map.of(
                        "pct", pctInt(roadRatio),
                        "roadKg", round2(roadKg),
                        "transportKg", round2(transportKg)
                    ))
                )));
            }
        }

        // 3. METRO_REGULAR
        if (transportEntries >= cfg.getMetroRegularMinEntries()) {
            double transitRatio = (double) transitEntries / transportEntries;
            if (transitRatio >= cfg.getMetroRegularRatio()) {
                return Optional.of(new PersonaDto("METRO_REGULAR", List.of(
                    new ReasonFactDto("TRANSIT_ENTRIES_SHARE", Map.of(
                        "transitEntries", transitEntries,
                        "transportEntries", transportEntries,
                        "pct", pctInt(transitRatio)
                    ))
                )));
            }
        }

        // 4. PLANT_FORWARD
        if (mealEntries >= cfg.getPlantForwardMinMeals()) {
            double vegRatio = (double) vegMealEntries / mealEntries;
            if (vegRatio >= cfg.getPlantForwardVegRatio()) {
                return Optional.of(new PersonaDto("PLANT_FORWARD", List.of(
                    new ReasonFactDto("VEG_MEAL_SHARE", Map.of(
                        "vegMeals", vegMealEntries,
                        "totalMeals", mealEntries,
                        "pct", pctInt(vegRatio)
                    ))
                )));
            }
        }

        // 5. HOME_ENERGY_FOCUS
        if (totalKg.compareTo(BigDecimal.ZERO) > 0) {
            double elecRatio = electricityKg.divide(totalKg, 6, RoundingMode.HALF_UP).doubleValue();
            if (elecRatio >= cfg.getHomeEnergyRatio()) {
                return Optional.of(new PersonaDto("HOME_ENERGY_FOCUS", List.of(
                    new ReasonFactDto("ELECTRICITY_SHARE_OF_TOTAL", Map.of(
                        "pct", pctInt(elecRatio),
                        "electricityKg", round2(electricityKg),
                        "totalKg", round2(totalKg)
                    ))
                )));
            }
        }

        // 6. STEADY_LOGGER
        if (daysInPeriod > 0) {
            double coverage = (double) daysLogged / daysInPeriod;
            if (coverage >= cfg.getSteadyLoggerCoverage()) {
                return Optional.of(new PersonaDto("STEADY_LOGGER", List.of(
                    new ReasonFactDto("DAYS_LOGGED_COVERAGE", Map.of(
                        "daysLogged", daysLogged,
                        "daysInPeriod", daysInPeriod,
                        "pct", pctInt(coverage)
                    ))
                )));
            }
        }

        // 7. BALANCED fallback
        return Optional.of(new PersonaDto("BALANCED", List.of(
            new ReasonFactDto("BALANCED_ACTIVITY", Map.of(
                "daysLogged", daysLogged,
                "categoryCount", categoriesSeen.size()
            ))
        )));
    }

    private boolean isMealEntry(String upperType, String normGroup) {
        return upperType.startsWith("MEAL_")
            || normGroup.equals("meals")
            || normGroup.equals("indian breakfast and snacks")
            || normGroup.equals("rice dishes")
            || normGroup.equals("more meal types")
            || normGroup.equals("restaurant and takeaway");
    }

    private int pctInt(double ratio) {
        return (int) Math.round(ratio * 100.0);
    }

    private BigDecimal round2(BigDecimal v) {
        return v.setScale(2, RoundingMode.HALF_UP);
    }
}
