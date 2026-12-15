package com.sustainability.baseline.service;

import com.sustainability.baseline.dto.BaselineRequest;
import com.sustainability.baseline.dto.BaselineResponse;
import com.sustainability.baseline.dto.BaselineResponse.BreakdownItem;
import com.sustainability.baseline.entity.UserBaseline;
import com.sustainability.baseline.repository.UserBaselineRepository;
import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.emission.entity.EmissionFactor;
import com.sustainability.emission.repository.EmissionFactorRepository;
import com.sustainability.exception.ResourceNotFoundException;
import com.sustainability.user.entity.User;
import com.sustainability.user.entity.UserPreference;
import com.sustainability.user.repository.UserPreferenceRepository;
import com.sustainability.user.repository.UserRepository;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
public class BaselineService {

    public static final List<String> ASSUMPTIONS = List.of(
        "Commute is counted for both directions.",
        "Flights are spread evenly over 365 days.",
        "Electricity is for a 30 day period.",
        "Food assumes the chosen meal type for every meal.",
        "This is a rough estimate from your answers, not a measurement."
    );

    private static final BigDecimal TWO = new BigDecimal("2");
    private static final BigDecimal SEVEN = new BigDecimal("7");
    private static final BigDecimal THIRTY = new BigDecimal("30");
    private static final BigDecimal DAYS_IN_YEAR = new BigDecimal("365");

    private final UserBaselineRepository baselineRepository;
    private final EmissionFactorRepository emissionFactorRepository;
    private final UserRepository userRepository;
    private final UserPreferenceRepository userPreferenceRepository;

    public BaselineService(
        UserBaselineRepository baselineRepository,
        EmissionFactorRepository emissionFactorRepository,
        UserRepository userRepository,
        UserPreferenceRepository userPreferenceRepository
    ) {
        this.baselineRepository = baselineRepository;
        this.emissionFactorRepository = emissionFactorRepository;
        this.userRepository = userRepository;
        this.userPreferenceRepository = userPreferenceRepository;
    }

    private User getAuthenticatedUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || auth.getName() == null) {
            throw new BadCredentialsException("No authenticated user in security context");
        }
        String email = auth.getName().toLowerCase().trim();
        return userRepository.findByEmail(email)
            .orElseThrow(() -> new ResourceNotFoundException("Authenticated user not found: " + email));
    }

    @Transactional(readOnly = true)
    public Optional<BaselineResponse> getBaseline() {
        User user = getAuthenticatedUser();
        return baselineRepository.findByUserId(user.getId()).map(this::toResponse);
    }

    @Transactional
    public BaselineResponse saveBaseline(BaselineRequest request) {
        User user = getAuthenticatedUser();

        boolean hasCommute = request.commuteDistanceKm() != null || request.commuteDaysPerWeek() != null
            || (request.commuteActivityType() != null && !request.commuteActivityType().isBlank());
        boolean hasFood = request.mealsPerDay() != null
            || (request.mealActivityType() != null && !request.mealActivityType().isBlank());
        boolean hasElectricity = request.electricityKwh30Days() != null;
        boolean hasFlights = request.flightsPerYear() != null || request.flightDistanceKm() != null
            || (request.flightHaul() != null && !request.flightHaul().isBlank());

        if (!hasCommute && !hasFood && !hasElectricity && !hasFlights) {
            throw new IllegalArgumentException("Please fill in at least one section to compute an estimate.");
        }

        List<BreakdownItem> items = new ArrayList<>();
        List<String> notIncluded = new ArrayList<>();
        BigDecimal total = BigDecimal.ZERO;

        if (hasCommute) {
            if (request.commuteActivityType() == null || request.commuteActivityType().isBlank()
                || request.commuteDistanceKm() == null || request.commuteDaysPerWeek() == null) {
                throw new IllegalArgumentException("Commute requires mode, one-way distance, and days per week.");
            }
            Optional<EmissionFactor> factorOpt = emissionFactorRepository
                .findFirstByActivityTypeAndActiveTrueAndVerifiedTrue(request.commuteActivityType().trim());
            if (factorOpt.isEmpty() || factorOpt.get().getCategory() != ActivityCategory.TRANSPORTATION) {
                notIncluded.add("COMMUTE");
            } else {
                EmissionFactor f = factorOpt.get();
                BigDecimal daily = request.commuteDistanceKm()
                    .multiply(TWO)
                    .multiply(BigDecimal.valueOf(request.commuteDaysPerWeek()))
                    .divide(SEVEN, 8, RoundingMode.HALF_UP)
                    .multiply(f.getFactorKgCo2e())
                    .setScale(4, RoundingMode.HALF_UP);
                total = total.add(daily);
                items.add(toBreakdownItem("COMMUTE", f, daily));
            }
        }

        if (hasFood) {
            if (request.mealActivityType() == null || request.mealActivityType().isBlank()
                || request.mealsPerDay() == null) {
                throw new IllegalArgumentException("Food requires meals per day and a meal type.");
            }
            Optional<EmissionFactor> factorOpt = emissionFactorRepository
                .findFirstByActivityTypeAndActiveTrueAndVerifiedTrue(request.mealActivityType().trim());
            if (factorOpt.isEmpty() || factorOpt.get().getCategory() != ActivityCategory.FOOD
                || !"serving".equals(factorOpt.get().getUnit())) {
                notIncluded.add("FOOD");
            } else {
                EmissionFactor f = factorOpt.get();
                BigDecimal daily = BigDecimal.valueOf(request.mealsPerDay())
                    .multiply(f.getFactorKgCo2e())
                    .setScale(4, RoundingMode.HALF_UP);
                total = total.add(daily);
                items.add(toBreakdownItem("FOOD", f, daily));
            }
        }

        if (hasElectricity) {
            Optional<EmissionFactor> factorOpt = emissionFactorRepository
                .findFirstByActivityTypeAndActiveTrueAndVerifiedTrue("ELECTRICITY_GRID");
            if (factorOpt.isEmpty()) {
                notIncluded.add("ELECTRICITY");
            } else {
                EmissionFactor f = factorOpt.get();
                BigDecimal daily = request.electricityKwh30Days()
                    .divide(THIRTY, 8, RoundingMode.HALF_UP)
                    .multiply(f.getFactorKgCo2e())
                    .setScale(4, RoundingMode.HALF_UP);
                total = total.add(daily);
                items.add(toBreakdownItem("ELECTRICITY", f, daily));
            }
        }

        if (hasFlights) {
            if (request.flightsPerYear() == null || request.flightDistanceKm() == null
                || request.flightHaul() == null || request.flightHaul().isBlank()) {
                throw new IllegalArgumentException("Flights require count per year, average distance, and haul length.");
            }
            String haul = request.flightHaul().trim().toUpperCase();
            if (!"SHORT".equals(haul) && !"LONG".equals(haul)) {
                throw new IllegalArgumentException("Flight haul must be SHORT or LONG.");
            }
            String flightType = "SHORT".equals(haul) ? "FLIGHT_SHORT_HAUL" : "FLIGHT_LONG_HAUL";
            Optional<EmissionFactor> factorOpt = emissionFactorRepository
                .findFirstByActivityTypeAndActiveTrueAndVerifiedTrue(flightType);
            if (factorOpt.isEmpty()) {
                notIncluded.add("FLIGHTS");
            } else {
                EmissionFactor f = factorOpt.get();
                BigDecimal daily = BigDecimal.valueOf(request.flightsPerYear())
                    .multiply(request.flightDistanceKm())
                    .divide(DAYS_IN_YEAR, 8, RoundingMode.HALF_UP)
                    .multiply(f.getFactorKgCo2e())
                    .setScale(4, RoundingMode.HALF_UP);
                total = total.add(daily);
                items.add(toBreakdownItem("FLIGHTS", f, daily));
            }
        }

        Map<String, Object> answersMap = buildAnswersMap(request);
        Map<String, Object> breakdownMap = new LinkedHashMap<>();
        breakdownMap.put("items", items.stream().map(this::itemToMap).toList());
        breakdownMap.put("notIncluded", notIncluded);

        UserBaseline baseline = baselineRepository.findByUserId(user.getId())
            .orElseGet(() -> UserBaseline.builder().user(user).build());
        baseline.setAnswers(answersMap);
        baseline.setDailyKgEstimate(total.setScale(4, RoundingMode.HALF_UP));
        baseline.setBreakdown(breakdownMap);

        UserBaseline saved = baselineRepository.save(baseline);
        return toResponse(saved);
    }

    @Transactional
    public void deleteBaseline() {
        User user = getAuthenticatedUser();
        baselineRepository.deleteByUserId(user.getId());
    }

    @Transactional
    public void dismissPrompt() {
        User user = getAuthenticatedUser();
        UserPreference pref = userPreferenceRepository.findByUserId(user.getId())
            .orElseGet(() -> UserPreference.builder()
                .user(user)
                .country("India")
                .currency("INR")
                .dietType("VEGETARIAN")
                .primaryTransport("METRO")
                .householdSize(1)
                .focusCategories("TRANSPORTATION,ELECTRICITY")
                .build());
        pref.setBaselinePromptDismissed(true);
        userPreferenceRepository.save(pref);
    }

    private BreakdownItem toBreakdownItem(String section, EmissionFactor f, BigDecimal daily) {
        return new BreakdownItem(
            section,
            f.getActivityType(),
            f.getDisplayName(),
            daily,
            f.getFactorKgCo2e(),
            f.getUnit(),
            f.getSourceName(),
            f.getSourceYear(),
            f.getSourceUrl()
        );
    }

    private Map<String, Object> itemToMap(BreakdownItem item) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("section", item.section());
        map.put("activityType", item.activityType());
        map.put("displayName", item.displayName());
        map.put("dailyKg", item.dailyKg());
        map.put("factorUsed", item.factorUsed());
        map.put("unit", item.unit());
        map.put("sourceName", item.sourceName());
        map.put("sourceYear", item.sourceYear());
        map.put("sourceUrl", item.sourceUrl());
        return map;
    }

    private Map<String, Object> buildAnswersMap(BaselineRequest req) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("commuteActivityType", req.commuteActivityType());
        m.put("commuteDistanceKm", req.commuteDistanceKm());
        m.put("commuteDaysPerWeek", req.commuteDaysPerWeek());
        m.put("mealsPerDay", req.mealsPerDay());
        m.put("mealActivityType", req.mealActivityType());
        m.put("electricityKwh30Days", req.electricityKwh30Days());
        m.put("flightsPerYear", req.flightsPerYear());
        m.put("flightDistanceKm", req.flightDistanceKm());
        m.put("flightHaul", req.flightHaul());
        return m;
    }

    @SuppressWarnings("unchecked")
    private BaselineResponse toResponse(UserBaseline entity) {
        Map<String, Object> raw = entity.getBreakdown() != null ? entity.getBreakdown() : Map.of();
        List<Map<String, Object>> rawItems = raw.get("items") instanceof List<?> list
            ? (List<Map<String, Object>>) list
            : List.of();
        List<BreakdownItem> items = rawItems.stream()
            .map(m -> new BreakdownItem(
                asString(m.get("section")),
                asString(m.get("activityType")),
                asString(m.get("displayName")),
                asBigDecimal(m.get("dailyKg")),
                asBigDecimal(m.get("factorUsed")),
                asString(m.get("unit")),
                asString(m.get("sourceName")),
                asString(m.get("sourceYear")),
                asString(m.get("sourceUrl"))
            ))
            .toList();
        List<String> notIncluded = raw.get("notIncluded") instanceof List<?> list
            ? list.stream().map(String::valueOf).toList()
            : List.of();

        return new BaselineResponse(
            entity.getId(),
            entity.getAnswers(),
            entity.getDailyKgEstimate(),
            items,
            notIncluded,
            ASSUMPTIONS,
            entity.getUpdatedAt()
        );
    }

    private String asString(Object o) {
        return o == null ? null : String.valueOf(o);
    }

    private BigDecimal asBigDecimal(Object o) {
        if (o == null) return BigDecimal.ZERO;
        if (o instanceof BigDecimal bd) return bd;
        return new BigDecimal(String.valueOf(o));
    }
}
