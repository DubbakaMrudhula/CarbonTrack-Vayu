package com.sustainability.planner.service;

import com.sustainability.analytics.repository.AnalyticsRepository;
import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.emission.entity.EmissionFactor;
import com.sustainability.exception.ResourceNotFoundException;
import com.sustainability.planner.dto.WhatIfRequest;
import com.sustainability.planner.dto.WhatIfResponse;
import com.sustainability.planner.dto.WhatIfSuggestionDto;
import com.sustainability.planner.dto.WhatIfSuggestionsResponse;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@Transactional(readOnly = true)
public class WhatIfService {

    private static final BigDecimal MAX_PHYSICAL_QTY = new BigDecimal("20000");
    private static final BigDecimal MAX_CURRENCY_QTY = new BigDecimal("1000000");

    public static final List<String> ASSUMPTIONS = List.of(
        "The same activity is repeated every week.",
        "Quantity is the same in both options.",
        "Estimates use the emission factors in this app."
    );

    private final TransportFactorHelper helper;
    private final AnalyticsRepository analyticsRepository;
    private final UserRepository userRepository;

    public WhatIfService(
        TransportFactorHelper helper,
        AnalyticsRepository analyticsRepository,
        UserRepository userRepository
    ) {
        this.helper = helper;
        this.analyticsRepository = analyticsRepository;
        this.userRepository = userRepository;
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

    public WhatIfSuggestionsResponse getSuggestions() {
        return getSuggestions(null);
    }

    public WhatIfSuggestionsResponse getSuggestions(ActivityCategory category) {
        User user = getAuthenticatedUser();
        LocalDate to = LocalDate.now();
        LocalDate from = to.minusDays(29);

        List<Object[]> rows = analyticsRepository.findTopActivityTypes(user.getId(), from, to);
        List<Object[]> filteredRows = rows.stream()
            .filter(r -> category == null || r[1] == category)
            .limit(5)
            .toList();

        if (filteredRows.isEmpty()) {
            String msg = category == null
                ? "No activities logged in the last 30 days."
                : "No " + category.name().toLowerCase() + " activities logged in the last 30 days.";
            return new WhatIfSuggestionsResponse(Collections.emptyList(), msg);
        }

        Map<String, EmissionFactor> factorMap = helper.findActiveVerifiedFactors(category).stream()
            .collect(Collectors.toMap(
                f -> f.getCategory().name() + "::" + f.getActivityType(),
                f -> f,
                (a, b) -> a
            ));

        List<WhatIfSuggestionDto> suggestions = new ArrayList<>();
        for (Object[] r : filteredRows) {
            String type = (String) r[0];
            ActivityCategory rowCategory = (ActivityCategory) r[1];
            BigDecimal totalKg = ((BigDecimal) r[2]).setScale(4, RoundingMode.HALF_UP);
            BigDecimal totalQty = r[3] != null ? (BigDecimal) r[3] : BigDecimal.ZERO;
            BigDecimal avgPerWeek = totalQty
                .divide(new BigDecimal("30"), 6, RoundingMode.HALF_UP)
                .multiply(new BigDecimal("7"))
                .setScale(2, RoundingMode.HALF_UP);

            EmissionFactor f = factorMap.get(rowCategory.name() + "::" + type);
            suggestions.add(new WhatIfSuggestionDto(
                rowCategory,
                type,
                f != null ? f.getDisplayName() : type,
                f != null ? f.getDisplayNameHi() : null,
                f != null ? f.getDisplayNameTe() : null,
                avgPerWeek,
                f != null ? f.getUnit() : helper.getDefaultUnit(rowCategory),
                totalKg
            ));
        }

        return new WhatIfSuggestionsResponse(suggestions, null);
    }

    public WhatIfResponse simulate(WhatIfRequest request) {
        EmissionFactor fromFactor = helper
            .findActiveVerifiedFactor(request.category(), request.fromActivityType(), request.unit())
            .orElseThrow(() -> new IllegalArgumentException(
                "Current option must be an active, verified factor: " + request.fromActivityType()
            ));

        ActivityCategory resolvedCategory = request.category() != null
            ? request.category()
            : fromFactor.getCategory();

        EmissionFactor toFactor = helper
            .findActiveVerifiedFactor(resolvedCategory, request.toActivityType(), request.unit())
            .orElseThrow(() -> new IllegalArgumentException(
                "Alternative option must be an active, verified factor in the same category: " + request.toActivityType()
            ));

        if (!helper.areUnitsCompatible(fromFactor.getUnit(), toFactor.getUnit())) {
            throw new IllegalArgumentException(
                "Options have incompatible units: " + fromFactor.getUnit() + " and " + toFactor.getUnit()
            );
        }

        BigDecimal maxAllowed = helper.isCurrencyUnit(fromFactor.getUnit()) ? MAX_CURRENCY_QTY : MAX_PHYSICAL_QTY;
        if (request.quantityPerOccurrence() == null
            || request.quantityPerOccurrence().compareTo(BigDecimal.ZERO) <= 0
            || request.quantityPerOccurrence().compareTo(maxAllowed) > 0) {
            throw new IllegalArgumentException(
                "Quantity per occurrence must be greater than 0 and at most " + maxAllowed.toPlainString() + "."
            );
        }

        BigDecimal totalOccurrences = BigDecimal.valueOf(request.occurrencesPerWeek())
            .multiply(BigDecimal.valueOf(request.weeks()));
        BigDecimal totalQuantity = request.quantityPerOccurrence().multiply(totalOccurrences);

        BigDecimal baselineKg = totalQuantity.multiply(fromFactor.getFactorKgCo2e())
            .setScale(4, RoundingMode.HALF_UP);
        BigDecimal alternativeKg = totalQuantity.multiply(toFactor.getFactorKgCo2e())
            .setScale(4, RoundingMode.HALF_UP);
        BigDecimal savingKg = baselineKg.subtract(alternativeKg)
            .setScale(4, RoundingMode.HALF_UP);

        BigDecimal savingPercent = null;
        if (baselineKg.compareTo(BigDecimal.ZERO) > 0) {
            savingPercent = savingKg.multiply(new BigDecimal("100"))
                .divide(baselineKg, 2, RoundingMode.HALF_UP);
        }

        return new WhatIfResponse(
            baselineKg,
            alternativeKg,
            savingKg,
            savingPercent,
            toSummary(fromFactor),
            toSummary(toFactor),
            ASSUMPTIONS
        );
    }

    private WhatIfResponse.FactorSummaryDto toSummary(EmissionFactor f) {
        return new WhatIfResponse.FactorSummaryDto(
            f.getActivityType(),
            f.getDisplayName(),
            f.getDisplayNameHi(),
            f.getDisplayNameTe(),
            f.getUnit(),
            f.getFactorKgCo2e(),
            f.getSourceName(),
            f.getSourceYear(),
            f.getSourceUrl()
        );
    }
}
