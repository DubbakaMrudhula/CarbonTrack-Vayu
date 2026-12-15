package com.sustainability.activity.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.sustainability.activity.dto.ActivityRequest;
import com.sustainability.activity.dto.ActivityResponse;
import com.sustainability.activity.dto.ImageAnalysisDtos.ImageActivityAnalysisResponse;
import com.sustainability.activity.entity.ActivitySource;
import com.sustainability.common.RateLimiter;
import com.sustainability.config.AppProperties;
import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.emission.entity.EmissionFactor;
import com.sustainability.emission.repository.EmissionFactorRepository;
import com.sustainability.emission.service.EmissionCalculator;
import com.sustainability.exception.ResourceNotFoundException;
import com.sustainability.exception.TooManyRequestsException;
import com.sustainability.recommendation.service.GeminiRecommendationClient;
import com.sustainability.recommendation.service.GeminiRecommendationClient.StructuredJsonResult;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Base64;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class GeminiImageAnalysisService {

    private static final long MAX_BYTES = 5L * 1024 * 1024;
    private static final Set<String> ALLOWED_MIME_TYPES = Set.of(
        "image/jpeg", "image/jpg", "image/png", "image/webp", "image/heic", "image/heif"
    );

    private final UserRepository userRepository;
    private final EmissionFactorRepository factorRepository;
    private final EmissionCalculator emissionCalculator;
    private final ActivityService activityService;
    private final GeminiRecommendationClient geminiClient;
    private final RateLimiter rateLimiter;
    private final AppProperties appProperties;

    public GeminiImageAnalysisService(
        UserRepository userRepository,
        EmissionFactorRepository factorRepository,
        EmissionCalculator emissionCalculator,
        ActivityService activityService,
        GeminiRecommendationClient geminiClient,
        RateLimiter rateLimiter,
        AppProperties appProperties
    ) {
        this.userRepository = userRepository;
        this.factorRepository = factorRepository;
        this.emissionCalculator = emissionCalculator;
        this.activityService = activityService;
        this.geminiClient = geminiClient;
        this.rateLimiter = rateLimiter;
        this.appProperties = appProperties;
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

    @Transactional
    public ImageActivityAnalysisResponse analyzeAndOptionallyLog(
        MultipartFile file,
        boolean autoLog,
        LocalDate requestedDate
    ) {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Please select an image file to analyze.");
        }
        if (file.getSize() > MAX_BYTES) {
            throw new IllegalArgumentException("Image file must be 5 MB or smaller.");
        }

        byte[] imageBytes;
        try {
            imageBytes = file.getBytes();
        } catch (IOException ex) {
            throw new IllegalArgumentException("Could not read uploaded image bytes.");
        }
        return analyzeImageBytes(imageBytes, file.getContentType(), autoLog, requestedDate);
    }

    @Transactional
    public ImageActivityAnalysisResponse analyzeBase64AndOptionallyLog(
        String imageBase64,
        String rawMime,
        boolean autoLog,
        LocalDate requestedDate
    ) {
        if (!StringUtils.hasText(imageBase64)) {
            throw new IllegalArgumentException("Please select an image file to analyze.");
        }
        String normalizedBase64 = imageBase64.trim();
        int commaIdx = normalizedBase64.indexOf(',');
        String resolvedMime = rawMime;
        if (normalizedBase64.startsWith("data:") && commaIdx > 0) {
            if (!StringUtils.hasText(resolvedMime)) {
                String header = normalizedBase64.substring(5, commaIdx);
                int semiIdx = header.indexOf(';');
                resolvedMime = semiIdx > 0 ? header.substring(0, semiIdx) : header;
            }
            normalizedBase64 = normalizedBase64.substring(commaIdx + 1).trim();
        }
        byte[] imageBytes;
        try {
            imageBytes = Base64.getDecoder().decode(normalizedBase64);
        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException("Invalid base64 image payload.");
        }
        if (imageBytes.length == 0) {
            throw new IllegalArgumentException("Please select an image file to analyze.");
        }
        if (imageBytes.length > MAX_BYTES) {
            throw new IllegalArgumentException("Image file must be 5 MB or smaller.");
        }
        return analyzeImageBytes(imageBytes, resolvedMime, autoLog, requestedDate);
    }

    private ImageActivityAnalysisResponse analyzeImageBytes(
        byte[] imageBytes,
        String rawContentType,
        boolean autoLog,
        LocalDate requestedDate
    ) {
        User user = getAuthenticatedUser();
        if (!rateLimiter.allowRequest("image-analyze:" + user.getId(), 15, Duration.ofHours(1))) {
            throw new TooManyRequestsException("Too many photo scans this hour. Please wait and try again.");
        }

        String rawMime = rawContentType != null ? rawContentType.trim().toLowerCase(Locale.ROOT) : "";
        if (!ALLOWED_MIME_TYPES.contains(rawMime)) {
            throw new IllegalArgumentException("Unsupported image format. Upload JPEG, PNG, or WEBP.");
        }
        String mimeType = "image/jpg".equals(rawMime) ? "image/jpeg" : rawMime;

        List<EmissionFactor> activeFactors = factorRepository.findByActiveTrueOrderBySortOrderAscDisplayNameAsc();
        if (activeFactors.isEmpty()) {
            throw new IllegalStateException("No active emission factors are configured.");
        }

        String preferredCurrency = (user.getPreference() != null && StringUtils.hasText(user.getPreference().getCurrency()))
            ? user.getPreference().getCurrency().trim().toUpperCase(Locale.ROOT)
            : "INR";

        String prompt = buildVisionPrompt(activeFactors, preferredCurrency);
        String base64 = Base64.getEncoder().encodeToString(imageBytes);

        List<Map<String, Object>> parts = List.of(
            Map.of("text", prompt),
            Map.of("inlineData", Map.of("mimeType", mimeType, "data", base64))
        );

        StructuredJsonResult res = geminiClient.generateJsonFromParts(
            parts,
            0.2,
            "Gemini API key is not configured. Add GEMINI_API_KEY in .env to enable photo activity scanning.",
            null
        );
        if (!res.success() || res.json() == null) {
            throw new IllegalStateException(res.errorMessage() != null ? res.errorMessage() : "Gemini could not analyze the image.");
        }

        JsonNode json = res.json();
        String detectedItem = cleanText(json.path("detectedItem").asText("Detected activity"), 120);
        String confidence = normalizeConfidence(json.path("confidence").asText("MEDIUM"));
        String reasoning = cleanText(json.path("reasoning").asText(""), 240);
        String rawCategory = json.path("category").asText("");
        String rawType = json.path("matchedActivityType").asText("");
        String rawUnit = json.path("unit").asText("");

        BigDecimal geminiFactor = parsePositiveDecimal(json.path("estimatedFactorKgCo2e"), 6);
        BigDecimal rawQuantity = parsePositiveDecimal(json.path("quantity"), 4);

        EmissionFactor matched = resolveFactor(activeFactors, rawType, rawUnit, rawCategory, detectedItem, preferredCurrency);
        if (matched == null) {
            return new ImageActivityAnalysisResponse(
                false, false, null, detectedItem, confidence, reasoning,
                null, null, null, rawQuantity, rawUnit, null, null, null,
                null, geminiFactor,
                "Could not confidently match this image to an active Vayu emission factor. Please log manually."
            );
        }

        BigDecimal effectiveQty = rawQuantity != null ? rawQuantity : BigDecimal.ONE;
        if (effectiveQty.compareTo(new BigDecimal("0.0001")) < 0) {
            effectiveQty = BigDecimal.ONE;
        }
        if (matched.getMaxQuantity() != null && effectiveQty.compareTo(matched.getMaxQuantity()) > 0) {
            effectiveQty = matched.getMaxQuantity();
        }
        effectiveQty = effectiveQty.setScale(2, RoundingMode.HALF_UP);
        if (effectiveQty.compareTo(BigDecimal.ZERO) <= 0) {
            effectiveQty = new BigDecimal("1.00");
        }

        BigDecimal calculatedKg = emissionCalculator.calculate(effectiveQty, matched.getFactorKgCo2e());

        boolean logged = false;
        Long loggedActivityId = null;
        String warningMessage = null;

        if (autoLog) {
            ZoneId zone = ZoneId.of(StringUtils.hasText(appProperties.getTimezone()) ? appProperties.getTimezone() : "Asia/Kolkata");
            LocalDate today = LocalDate.now(zone);
            LocalDate targetDate = (requestedDate != null && !requestedDate.isAfter(today)) ? requestedDate : today;

            ActivityRequest req = ActivityRequest.builder()
                .category(matched.getCategory())
                .activityType(matched.getActivityType())
                .quantity(effectiveQty)
                .unit(matched.getUnit())
                .logDate(targetDate)
                .notes("Photo scan: " + detectedItem)
                .clientRequestId(UUID.randomUUID())
                .source(ActivitySource.MANUAL)
                .build();

            ActivityResponse saved = activityService.createActivityForUser(user, req, ActivitySource.MANUAL, null);
            logged = true;
            loggedActivityId = saved.getId();
        }

        return new ImageActivityAnalysisResponse(
            true,
            logged,
            loggedActivityId,
            detectedItem,
            confidence,
            reasoning,
            matched.getCategory(),
            matched.getActivityType(),
            matched.getDisplayName(),
            effectiveQty,
            matched.getUnit(),
            matched.getFactorKgCo2e(),
            matched.getSourceName(),
            matched.getSourceYear(),
            calculatedKg,
            geminiFactor,
            warningMessage
        );
    }

    private EmissionFactor resolveFactor(
        List<EmissionFactor> factors,
        String rawType,
        String rawUnit,
        String rawCategory,
        String detectedItem,
        String preferredCurrency
    ) {
        String normType = rawType != null ? rawType.trim().toUpperCase(Locale.ROOT) : "";
        String normUnit = rawUnit != null ? rawUnit.trim() : "";

        if (!normType.isEmpty() && !normUnit.isEmpty()) {
            for (EmissionFactor f : factors) {
                if (normType.equalsIgnoreCase(f.getActivityType()) && normUnit.equalsIgnoreCase(f.getUnit())) {
                    return f;
                }
            }
        }
        if (!normType.isEmpty()) {
            EmissionFactor currencyMatch = null;
            EmissionFactor firstMatch = null;
            for (EmissionFactor f : factors) {
                if (normType.equalsIgnoreCase(f.getActivityType())) {
                    if (firstMatch == null) firstMatch = f;
                    if (preferredCurrency.equalsIgnoreCase(f.getUnit())) {
                        currencyMatch = f;
                        break;
                    }
                }
            }
            if (currencyMatch != null) return currencyMatch;
            if (firstMatch != null) return firstMatch;
        }

        ActivityCategory parsedCategory = parseCategory(rawCategory);
        String needle = detectedItem != null ? detectedItem.toLowerCase(Locale.ROOT) : "";
        for (EmissionFactor f : factors) {
            if (parsedCategory != null && f.getCategory() != parsedCategory) {
                continue;
            }
            String disp = f.getDisplayName() != null ? f.getDisplayName().toLowerCase(Locale.ROOT) : "";
            if (!disp.isEmpty() && (needle.contains(disp) || disp.contains(needle))) {
                return f;
            }
        }
        if (parsedCategory != null) {
            for (EmissionFactor f : factors) {
                if (f.getCategory() == parsedCategory) {
                    if (parsedCategory != ActivityCategory.SHOPPING || preferredCurrency.equalsIgnoreCase(f.getUnit())) {
                        return f;
                    }
                }
            }
            for (EmissionFactor f : factors) {
                if (f.getCategory() == parsedCategory) return f;
            }
        }
        return null;
    }

    private ActivityCategory parseCategory(String raw) {
        if (!StringUtils.hasText(raw)) return null;
        try {
            return ActivityCategory.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            return null;
        }
    }

    private String normalizeConfidence(String raw) {
        if (raw == null) return "MEDIUM";
        String upper = raw.trim().toUpperCase(Locale.ROOT);
        return switch (upper) {
            case "HIGH", "MEDIUM", "LOW" -> upper;
            default -> "MEDIUM";
        };
    }

    private BigDecimal parsePositiveDecimal(JsonNode node, int scale) {
        if (node == null || node.isMissingNode() || node.isNull()) return null;
        try {
            BigDecimal val = node.isNumber() ? node.decimalValue() : new BigDecimal(node.asText().trim());
            if (val.compareTo(BigDecimal.ZERO) > 0) {
                return val.setScale(scale, RoundingMode.HALF_UP);
            }
        } catch (Exception ignored) {
            // Ignored
        }
        return null;
    }

    private String cleanText(String raw, int maxLen) {
        if (raw == null) return "";
        String cleaned = raw.replace('\u2014', ',').replace('\u2013', ',').trim();
        return cleaned.length() > maxLen ? cleaned.substring(0, maxLen).trim() : cleaned;
    }

    private String buildVisionPrompt(List<EmissionFactor> factors, String preferredCurrency) {
        StringBuilder sb = new StringBuilder();
        sb.append("You are Vayu, an expert sustainability image analyzer.\n");
        sb.append("Inspect the uploaded picture (receipt, utility bill, vehicle/transit ticket, meal/food item, or shopping item) ");
        sb.append("and map it to the single best matching active emission factor from the Vayu catalog below.\n");
        sb.append("User preferred shopping currency: ").append(preferredCurrency).append(".\n\n");
        sb.append("Active Vayu Emission Factors Catalog:\n");
        for (EmissionFactor f : factors) {
            sb.append("- activityType=").append(f.getActivityType())
              .append(" | category=").append(f.getCategory().name())
              .append(" | name=").append(f.getDisplayName())
              .append(" | unit=").append(f.getUnit())
              .append(" | factorKgCo2e=").append(f.getFactorKgCo2e().stripTrailingZeros().toPlainString())
              .append(" | maxQty=").append(f.getMaxQuantity().stripTrailingZeros().toPlainString())
              .append("\n");
        }
        sb.append("\nReturn strictly valid JSON matching this schema:\n");
        sb.append("{\n");
        sb.append("  \"detectedItem\": \"short clear description of what is in the picture\",\n");
        sb.append("  \"category\": \"TRANSPORTATION | ELECTRICITY | FOOD | SHOPPING\",\n");
        sb.append("  \"matchedActivityType\": \"exact activityType from catalog\",\n");
        sb.append("  \"quantity\": 1.0,\n");
        sb.append("  \"unit\": \"exact unit matching the selected factor\",\n");
        sb.append("  \"estimatedFactorKgCo2e\": 0.0,\n");
        sb.append("  \"confidence\": \"HIGH | MEDIUM | LOW\",\n");
        sb.append("  \"reasoning\": \"1 concise sentence explaining the item and quantity/factor estimate (no emojis, no em dashes)\"\n");
        sb.append("}\n");
        return sb.toString();
    }
}
