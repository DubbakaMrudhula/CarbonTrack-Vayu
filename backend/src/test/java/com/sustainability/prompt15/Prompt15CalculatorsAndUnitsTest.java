package com.sustainability.prompt15;

import com.sustainability.challenge.service.ChallengeEvaluator;
import com.sustainability.challenge.service.ChallengeEvaluator.ActivityEntry;
import com.sustainability.challenge.service.ChallengeEvaluator.RuleSpec;
import com.sustainability.config.AppProperties;
import com.sustainability.crew.service.CrewAggregateService;
import com.sustainability.crew.service.CrewAggregateService.MemberWeekInput;
import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.explore.dto.ExploreDtos.GardenCellDto;
import com.sustainability.explore.service.GardenCalculator;
import com.sustainability.explore.service.HeatmapCacheService;
import com.sustainability.wrapped.dto.WrappedResponse.PersonaDto;
import com.sustainability.wrapped.service.PersonaCalculator;
import com.sustainability.wrapped.service.PersonaCalculator.WrappedEntry;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;

class Prompt15CalculatorsAndUnitsTest {

    @Test
    void personaCalculatorCoversAllRulesPriorityAndMinimumDays() {
        PersonaCalculator calc = new PersonaCalculator();
        AppProperties.Wrapped cfg = new AppProperties.Wrapped();

        // Fewer than 7 logged days -> empty
        assertThat(calc.calculate(List.of(new WrappedEntry(ActivityCategory.TRANSPORTATION, "CAR_PETROL", "Car (own)", new BigDecimal("5"))), 6, 30, cfg))
            .isEmpty();

        // Priority: FREQUENT_FLYER beats ROAD_WARRIOR when both air >= 50% and total transport >= 20%
        List<WrappedEntry> flyerEntries = List.of(
            new WrappedEntry(ActivityCategory.TRANSPORTATION, "FLIGHT_SHORT_HAUL", "Air", new BigDecimal("60")),
            new WrappedEntry(ActivityCategory.TRANSPORTATION, "CAR_PETROL", "Car (own)", new BigDecimal("40")),
            new WrappedEntry(ActivityCategory.ELECTRICITY, "ELECTRICITY_GRID", "Grid electricity", new BigDecimal("20"))
        );
        Optional<PersonaDto> flyer = calc.calculate(flyerEntries, 8, 30, cfg);
        assertThat(flyer).isPresent();
        assertThat(flyer.get().code()).isEqualTo("FREQUENT_FLYER");

        // ROAD_WARRIOR
        Optional<PersonaDto> road = calc.calculate(List.of(
            new WrappedEntry(ActivityCategory.TRANSPORTATION, "CAR_PETROL", "Car (own)", new BigDecimal("6")),
            new WrappedEntry(ActivityCategory.TRANSPORTATION, "METRO", "Rail and metro", new BigDecimal("4"))
        ), 7, 30, cfg);
        assertThat(road.get().code()).isEqualTo("ROAD_WARRIOR");

        // METRO_REGULAR (>=5 transport entries, >=50% transit entries, road < 60%)
        Optional<PersonaDto> metro = calc.calculate(List.of(
            new WrappedEntry(ActivityCategory.TRANSPORTATION, "METRO", "Rail and metro", new BigDecimal("1")),
            new WrappedEntry(ActivityCategory.TRANSPORTATION, "BUS_CITY", "Bus", new BigDecimal("1")),
            new WrappedEntry(ActivityCategory.TRANSPORTATION, "METRO", "Rail and metro", new BigDecimal("1")),
            new WrappedEntry(ActivityCategory.TRANSPORTATION, "WALKING", "Walking and cycling", new BigDecimal("0")),
            new WrappedEntry(ActivityCategory.TRANSPORTATION, "TWO_WHEELER_PETROL", "Two-wheeler", new BigDecimal("3"))
        ), 7, 30, cfg);
        assertThat(metro.get().code()).isEqualTo("METRO_REGULAR");

        // PLANT_FORWARD (>=10 meals and >=70% veg/vegan)
        List<WrappedEntry> meals = new java.util.ArrayList<>();
        for (int i = 0; i < 7; i++) meals.add(new WrappedEntry(ActivityCategory.FOOD, "MEAL_VEGAN", "Meals", new BigDecimal("1")));
        for (int i = 0; i < 3; i++) meals.add(new WrappedEntry(ActivityCategory.FOOD, "MEAL_NON_VEG_CHICKEN", "Meals", new BigDecimal("4")));
        assertThat(calc.calculate(meals, 7, 30, cfg).get().code()).isEqualTo("PLANT_FORWARD");

        // HOME_ENERGY_FOCUS (>=50% electricity)
        assertThat(calc.calculate(List.of(
            new WrappedEntry(ActivityCategory.ELECTRICITY, "ELECTRICITY_GRID", "Grid electricity", new BigDecimal("50")),
            new WrappedEntry(ActivityCategory.FOOD, "RICE", "Staples and produce", new BigDecimal("50"))
        ), 7, 30, cfg).get().code()).isEqualTo("HOME_ENERGY_FOCUS");

        // STEADY_LOGGER (>=80% days)
        assertThat(calc.calculate(List.of(
            new WrappedEntry(ActivityCategory.FOOD, "RICE", "Staples and produce", new BigDecimal("2"))
        ), 24, 30, cfg).get().code()).isEqualTo("STEADY_LOGGER");

        // BALANCED fallback
        assertThat(calc.calculate(List.of(
            new WrappedEntry(ActivityCategory.FOOD, "RICE", "Staples and produce", new BigDecimal("2")),
            new WrappedEntry(ActivityCategory.ELECTRICITY, "ELECTRICITY_GRID", "Grid electricity", new BigDecimal("1"))
        ), 7, 30, cfg).get().code()).isEqualTo("BALANCED");
    }

    @Test
    void challengeEvaluatorEvaluatesAllFiveRulesAccurately() {
        ChallengeEvaluator eval = new ChallengeEvaluator();
        LocalDate mon = LocalDate.of(2026, 11, 23);

        // DAY_WITHOUT_GROUPS: Tue had both a bus and a cab trip -> NOT clean; Mon & Wed clean -> 2 days; Thu..Sun unlogged -> not counted
        List<ActivityEntry> entries = List.of(
            new ActivityEntry(mon, ActivityCategory.FOOD, "RICE", "Staples and produce", BigDecimal.ONE),
            new ActivityEntry(mon.plusDays(1), ActivityCategory.TRANSPORTATION, "BUS_CITY", "Bus", BigDecimal.ONE),
            new ActivityEntry(mon.plusDays(1), ActivityCategory.TRANSPORTATION, "CAB_PETROL", "Cab or taxi", BigDecimal.TEN),
            new ActivityEntry(mon.plusDays(2), ActivityCategory.TRANSPORTATION, "METRO", "Rail and metro", BigDecimal.ONE),
            new ActivityEntry(mon.plusDays(3), ActivityCategory.FOOD, "MEAL_VEGAN", "Meals", BigDecimal.ONE)
        );
        var noCar = eval.evaluate(
            new RuleSpec("DAY_WITHOUT_GROUPS", 3, ActivityCategory.TRANSPORTATION, Map.of("groups", List.of("Car (own)", "Cab or taxi"))),
            entries, List.of(), 3, 1.0, false
        );
        assertThat(noCar.progress()).isEqualTo(3);
        assertThat(noCar.completed()).isTrue();

        // DAYS_WITH_GROUPS
        var pub = eval.evaluate(
            new RuleSpec("DAYS_WITH_GROUPS", 2, ActivityCategory.TRANSPORTATION, Map.of("groups", List.of("Bus", "Rail and metro"))),
            entries, List.of(), 3, 1.0, false
        );
        assertThat(pub.progress()).isEqualTo(2);
        assertThat(pub.completed()).isTrue();

        // DAYS_WITH_TYPES
        var vegan = eval.evaluate(
            new RuleSpec("DAYS_WITH_TYPES", 2, ActivityCategory.FOOD, Map.of("types", List.of("MEAL_VEGAN"))),
            entries, List.of(), 3, 1.0, false
        );
        assertThat(vegan.progress()).isEqualTo(1);
        assertThat(vegan.completed()).isFalse();

        // LOG_DAYS
        var logDays = eval.evaluate(new RuleSpec("LOG_DAYS", 4, null, Map.of()), entries, List.of(), 3, 1.0, false);
        assertThat(logDays.progress()).isEqualTo(4);
        assertThat(logDays.completed()).isTrue();

        // WEEK_TOTAL_BELOW_OWN_AVERAGE: incomplete mid-week, complete on finalize when total <= 90% avg
        List<BigDecimal> prior4 = List.of(new BigDecimal("20"), new BigDecimal("20"), new BigDecimal("20"), BigDecimal.ZERO);
        var midWeek = eval.evaluate(
            new RuleSpec("WEEK_TOTAL_BELOW_OWN_AVERAGE", 1, ActivityCategory.TRANSPORTATION, Map.of("pct", 90)),
            entries, prior4, 3, 1.0, false
        );
        assertThat(midWeek.completed()).isFalse();

        var finalized = eval.evaluate(
            new RuleSpec("WEEK_TOTAL_BELOW_OWN_AVERAGE", 1, ActivityCategory.TRANSPORTATION, Map.of("pct", 90)),
            entries, prior4, 3, 1.0, true
        );
        assertThat(finalized.completed()).isTrue();
    }

    @Test
    void gardenCalculatorHeatmapQuartilesAndCrewAggregatePrivacyWork() {
        GardenCalculator gc = new GardenCalculator();
        LocalDate end = LocalDate.of(2026, 11, 29);
        Map<LocalDate, BigDecimal> daily = Map.of(
            end.minusDays(2), new BigDecimal("10.0"),
            end.minusDays(1), new BigDecimal("11.0"),
            end, new BigDecimal("11.1")
        );
        List<GardenCellDto> cells = gc.calculateCells(end, 4, daily, new BigDecimal("10.0"), 1.10);
        assertThat(cells).hasSize(4);
        assertThat(cells.get(0).state()).isEqualTo("SEED");
        assertThat(cells.get(1).state()).isEqualTo("THRIVING");
        assertThat(cells.get(2).state()).isEqualTo("STEADY");
        assertThat(cells.get(3).state()).isEqualTo("DRY");

        assertThat(HeatmapCacheService.computeQuartiles(List.of(
            new BigDecimal("1"), new BigDecimal("2"), new BigDecimal("3"), new BigDecimal("4")
        ))).containsExactly(
            new BigDecimal("1.0000"), new BigDecimal("2.0000"), new BigDecimal("3.0000"), new BigDecimal("4.0000")
        );

        CrewAggregateService cas = new CrewAggregateService();
        LocalDate ws = LocalDate.of(2026, 11, 23);
        var tooFew = cas.computeWeekAggregate(
            ws, ws.plusDays(6),
            List.of(
                new MemberWeekInput(true, List.of(), List.of()),
                new MemberWeekInput(true, List.of(), List.of()),
                new MemberWeekInput(false, List.of(), List.of())
            ),
            new RuleSpec("LOG_DAYS", 1, null, Map.of()), 1L, "LOG_5", 3, 1.0, false
        );
        assertThat(tooFew.available()).isFalse();
        assertThat(tooFew.reason()).isEqualTo("NEEDS_MORE_MEMBERS");
        assertThat(tooFew.crewTotalKg()).isNull();
        assertThat(tooFew.challenge().completedCount()).isNull();

        var enough = cas.computeWeekAggregate(
            ws, ws.plusDays(6),
            List.of(
                new MemberWeekInput(true, List.of(new ActivityEntry(ws, ActivityCategory.FOOD, "RICE", "Staples", new BigDecimal("7"))), List.of()),
                new MemberWeekInput(true, List.of(new ActivityEntry(ws, ActivityCategory.FOOD, "RICE", "Staples", new BigDecimal("7"))), List.of()),
                new MemberWeekInput(true, List.of(), List.of())
            ),
            new RuleSpec("LOG_DAYS", 1, null, Map.of()), 1L, "LOG_5", 3, 1.0, false
        );
        assertThat(enough.available()).isTrue();
        assertThat(enough.crewTotalKg()).isEqualByComparingTo("14.0000");
        assertThat(enough.challenge().completedCount()).isEqualTo(2);
        assertThat(enough.challenge().sharingMemberCount()).isEqualTo(3);
    }
}
