package com.sustainability.recommendation.service;

import com.sustainability.analytics.repository.AnalyticsRepository;
import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.emission.entity.EmissionFactor;
import com.sustainability.emission.repository.EmissionFactorRepository;
import com.sustainability.exception.ResourceNotFoundException;
import com.sustainability.recommendation.dto.AiRecommendationDto;
import com.sustainability.recommendation.dto.PotentialSavingDto;
import com.sustainability.recommendation.dto.RecommendationItemDto;
import com.sustainability.recommendation.dto.RecommendationTipDto;
import com.sustainability.recommendation.dto.RecommendationsResponse;
import com.sustainability.recommendation.entity.RecommendationTip;
import com.sustainability.recommendation.repository.RecommendationTipRepository;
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
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

@Service
@Transactional(readOnly = true)
public class RecommendationService {

    private static final long AI_CACHE_TTL_SECONDS = 600L;

    private record CachedAiEntry(
        GeminiRecommendationClient.GeminiResult result,
        Instant expiresAt
    ) {}

    private final AnalyticsRepository analyticsRepository;
    private final EmissionFactorRepository emissionFactorRepository;
    private final RecommendationTipRepository recommendationTipRepository;
    private final UserRepository userRepository;
    private final UserPreferenceRepository userPreferenceRepository;
    private final GeminiRecommendationClient geminiClient;

    private final Map<String, CachedAiEntry> aiCache = new ConcurrentHashMap<>();

    public RecommendationService(
        AnalyticsRepository analyticsRepository,
        EmissionFactorRepository emissionFactorRepository,
        RecommendationTipRepository recommendationTipRepository,
        UserRepository userRepository,
        UserPreferenceRepository userPreferenceRepository,
        GeminiRecommendationClient geminiClient
    ) {
        this.analyticsRepository = analyticsRepository;
        this.emissionFactorRepository = emissionFactorRepository;
        this.recommendationTipRepository = recommendationTipRepository;
        this.userRepository = userRepository;
        this.userPreferenceRepository = userPreferenceRepository;
        this.geminiClient = geminiClient;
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

    public RecommendationsResponse getRecommendations(int days) {
        return getRecommendations(days, false);
    }

    public RecommendationsResponse refreshRecommendations(int days) {
        return getRecommendations(days, true);
    }

    private RecommendationsResponse getRecommendations(int days, boolean forceRefresh) {
        if (days < 7 || days > 90) {
            throw new IllegalArgumentException("Days parameter must be between 7 and 90");
        }

        User user = getAuthenticatedUser();
        boolean aiConfigured = geminiClient.isConfigured();
        LocalDate to = LocalDate.now();
        LocalDate from = to.minusDays(days - 1L);

        List<Object[]> topRows = analyticsRepository.findTopActivityTypes(user.getId(), from, to);
        if (topRows.isEmpty()) {
            return new RecommendationsResponse(
                days,
                Collections.emptyList(),
                "No activities logged in the last " + days + " days.",
                "RULE_BASED",
                aiConfigured,
                null,
                Collections.emptyList(),
                aiConfigured
                    ? "Log at least one activity to receive personalized Gemini AI recommendations."
                    : "Gemini API key is not configured. Add GEMINI_API_KEY in .env or app.gemini.api-key in application.properties to enable AI recommendations."
            );
        }

        BigDecimal windowTotal = BigDecimal.ZERO;
        Map<String, BigDecimal> categoryTotals = new LinkedHashMap<>();
        for (ActivityCategory cat : ActivityCategory.values()) {
            categoryTotals.put(cat.name(), BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP));
        }
        for (Object[] r : topRows) {
            ActivityCategory cat = (ActivityCategory) r[1];
            BigDecimal emission = (BigDecimal) r[2];
            if (emission != null) {
                windowTotal = windowTotal.add(emission);
                if (cat != null) {
                    categoryTotals.put(cat.name(), categoryTotals.get(cat.name()).add(emission));
                }
            }
        }

        if (windowTotal.compareTo(BigDecimal.ZERO) <= 0) {
            return new RecommendationsResponse(
                days,
                Collections.emptyList(),
                "Total emissions for the last " + days + " days are zero.",
                "RULE_BASED",
                aiConfigured,
                null,
                Collections.emptyList(),
                null
            );
        }

        int limit = Math.min(5, topRows.size());
        List<RecommendationItemDto> items = new ArrayList<>(limit);
        List<EmissionFactor> allFactors = emissionFactorRepository.findAll();

        for (int i = 0; i < limit; i++) {
            Object[] row = topRows.get(i);
            String activityType = (String) row[0];
            ActivityCategory category = (ActivityCategory) row[1];
            BigDecimal totalKg = ((BigDecimal) row[2]).setScale(4, RoundingMode.HALF_UP);
            BigDecimal totalQty = (row[3] != null) ? ((BigDecimal) row[3]) : BigDecimal.ZERO;

            BigDecimal share = totalKg.multiply(new BigDecimal("100"))
                .divide(windowTotal, 2, RoundingMode.HALF_UP);

            List<EmissionFactor> factors = allFactors.stream()
                .filter(f -> activityType.equalsIgnoreCase(f.getActivityType()))
                .toList();

            String displayName = !factors.isEmpty() ? factors.get(0).getDisplayName() : activityType;
            String modeGroup = !factors.isEmpty() ? factors.get(0).getModeGroup() : null;

            List<RecommendationTip> matchedTips = findMatchingTips(activityType, modeGroup, category, 2);

            List<RecommendationTipDto> tipDtos = new ArrayList<>();
            for (RecommendationTip tip : matchedTips) {
                PotentialSavingDto saving = calculatePotentialSaving(tip, factors, totalQty);
                tipDtos.add(new RecommendationTipDto(
                    tip.getId(),
                    tip.getTitle(),
                    tip.getBody(),
                    tip.getComparisonNote(),
                    saving
                ));
            }

            items.add(new RecommendationItemDto(
                activityType,
                displayName,
                category,
                totalKg,
                share,
                tipDtos
            ));
        }

        String source = "RULE_BASED";
        String aiSummary = null;
        List<AiRecommendationDto> aiRecs = Collections.emptyList();
        String aiMessage = null;

        if (!aiConfigured) {
            aiMessage = "Gemini API key is not configured. Add GEMINI_API_KEY in .env or app.gemini.api-key in application.properties to enable personalized Gemini AI recommendations.";
        } else {
            String cacheKey = user.getId() + ":" + days + ":" + windowTotal.setScale(2, RoundingMode.HALF_UP) + ":" + topRows.size();
            GeminiRecommendationClient.GeminiResult geminiResult = null;

            if (!forceRefresh) {
                CachedAiEntry cached = aiCache.get(cacheKey);
                if (cached != null && cached.expiresAt().isAfter(Instant.now())) {
                    geminiResult = cached.result();
                }
            }

            if (geminiResult == null) {
                UserPreference preference = userPreferenceRepository.findByUserId(user.getId()).orElse(null);
                geminiResult = geminiClient.generateRecommendations(
                    days,
                    windowTotal,
                    categoryTotals,
                    items,
                    preference
                );
                if (geminiResult.success()) {
                    aiCache.put(cacheKey, new CachedAiEntry(geminiResult, Instant.now().plusSeconds(AI_CACHE_TTL_SECONDS)));
                }
            }

            if (geminiResult.success()) {
                source = "GEMINI";
                aiSummary = geminiResult.summary();
                aiRecs = geminiResult.recommendations();
            } else {
                aiMessage = geminiResult.errorMessage();
            }
        }

        // Return top 3 drivers for rule-based items to preserve Milestone 2 contract
        List<RecommendationItemDto> topThreeItems = items.size() > 3 ? items.subList(0, 3) : items;

        return new RecommendationsResponse(
            days,
            topThreeItems,
            null,
            source,
            aiConfigured,
            aiSummary,
            aiRecs,
            aiMessage
        );
    }

    private List<RecommendationTip> findMatchingTips(
        String activityType,
        String modeGroup,
        ActivityCategory category,
        int maxTips
    ) {
        List<RecommendationTip> result = new ArrayList<>();
        Set<Long> seenIds = new HashSet<>();

        // 1. Direct activity_type match
        if (activityType != null) {
            List<RecommendationTip> typeTips = recommendationTipRepository.findByActivityTypeAndActiveTrue(activityType);
            for (RecommendationTip t : typeTips) {
                if (seenIds.add(t.getId())) {
                    result.add(t);
                    if (result.size() >= maxTips) return result;
                }
            }
        }

        // 2. Mode group match
        if (modeGroup != null) {
            List<RecommendationTip> groupTips = recommendationTipRepository.findByModeGroupAndActiveTrue(modeGroup);
            for (RecommendationTip t : groupTips) {
                if (seenIds.add(t.getId())) {
                    result.add(t);
                    if (result.size() >= maxTips) return result;
                }
            }
        }

        // 3. Category fallback (activity_type is null and mode_group is null)
        List<RecommendationTip> catTips = recommendationTipRepository.findByCategoryAndActiveTrueOrderBySortOrderAsc(category);
        for (RecommendationTip t : catTips) {
            if (t.getActivityType() == null && t.getModeGroup() == null) {
                if (seenIds.add(t.getId())) {
                    result.add(t);
                    if (result.size() >= maxTips) return result;
                }
            }
        }

        return result;
    }

    private PotentialSavingDto calculatePotentialSaving(
        RecommendationTip tip,
        List<EmissionFactor> currentFactors,
        BigDecimal totalQty
    ) {
        if (tip.getAlternativeActivityType() == null || currentFactors.isEmpty() || totalQty.compareTo(BigDecimal.ZERO) <= 0) {
            return null;
        }

        EmissionFactor currentFactor = currentFactors.get(0);
        if (!currentFactor.isActive() || !currentFactor.isVerified() || currentFactor.getFactorKgCo2e() == null) {
            return null;
        }

        Optional<EmissionFactor> altOpt = emissionFactorRepository.findByActivityTypeAndUnit(
            tip.getAlternativeActivityType(),
            currentFactor.getUnit()
        );

        if (altOpt.isEmpty()) {
            return null;
        }

        EmissionFactor altFactor = altOpt.get();
        if (!altFactor.isActive() || !altFactor.isVerified() || altFactor.getFactorKgCo2e() == null) {
            return null;
        }

        if (!currentFactor.getUnit().equalsIgnoreCase(altFactor.getUnit())) {
            return null;
        }

        BigDecimal diff = currentFactor.getFactorKgCo2e().subtract(altFactor.getFactorKgCo2e());
        if (diff.compareTo(BigDecimal.ZERO) <= 0) {
            return null;
        }

        BigDecimal saving = totalQty.multiply(diff).setScale(4, RoundingMode.HALF_UP);
        return new PotentialSavingDto(
            altFactor.getActivityType(),
            altFactor.getDisplayName(),
            currentFactor.getFactorKgCo2e(),
            altFactor.getFactorKgCo2e(),
            currentFactor.getUnit(),
            saving,
            tip.getComparisonNote()
        );
    }
}
