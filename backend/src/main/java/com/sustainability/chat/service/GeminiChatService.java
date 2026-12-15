package com.sustainability.chat.service;

import com.sustainability.activity.entity.ActivityLog;
import com.sustainability.activity.repository.ActivityLogRepository;
import com.sustainability.chat.dto.ChatDtos.ChatRequest;
import com.sustainability.chat.dto.ChatDtos.ChatResponse;
import com.sustainability.chat.dto.ChatDtos.ChatTurnDto;
import com.sustainability.common.RateLimiter;
import com.sustainability.exception.ResourceNotFoundException;
import com.sustainability.exception.TooManyRequestsException;
import com.sustainability.recommendation.service.GeminiRecommendationClient;
import com.sustainability.recommendation.service.GeminiRecommendationClient.ChatMessageTurn;
import com.sustainability.recommendation.service.GeminiRecommendationClient.ChatTextResult;
import com.sustainability.user.entity.User;
import com.sustainability.user.entity.UserPreference;
import com.sustainability.user.repository.UserPreferenceRepository;
import com.sustainability.user.repository.UserRepository;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

@Service
public class GeminiChatService {

    private final GeminiRecommendationClient geminiClient;
    private final UserRepository userRepository;
    private final UserPreferenceRepository userPreferenceRepository;
    private final ObjectProvider<ActivityLogRepository> activityLogRepositoryProvider;
    private final RateLimiter rateLimiter;

    public GeminiChatService(
        GeminiRecommendationClient geminiClient,
        UserRepository userRepository,
        UserPreferenceRepository userPreferenceRepository,
        ObjectProvider<ActivityLogRepository> activityLogRepositoryProvider,
        RateLimiter rateLimiter
    ) {
        this.geminiClient = geminiClient;
        this.userRepository = userRepository;
        this.userPreferenceRepository = userPreferenceRepository;
        this.activityLogRepositoryProvider = activityLogRepositoryProvider;
        this.rateLimiter = rateLimiter;
    }

    @Transactional(readOnly = true)
    public ChatResponse chat(ChatRequest request) {
        User user = getAuthenticatedUser();
        if (!rateLimiter.allowRequest("gemini-chat:" + user.getId(), 30, Duration.ofHours(1))) {
            throw new TooManyRequestsException("Chat limit reached for this hour. Please wait a bit before sending more messages.");
        }

        UserPreference pref = userPreferenceRepository.findByUserId(user.getId()).orElse(null);
        BigDecimal weekTotal = resolveWeekTotal(user.getId());
        String dataSummary = resolveDetailedSummary(user.getId());
        String systemPrompt = buildSystemPrompt(user, pref, weekTotal, dataSummary);

        List<ChatMessageTurn> turns = new ArrayList<>();
        if (request.history() != null) {
            for (ChatTurnDto t : request.history()) {
                if (t != null && t.text() != null && !t.text().isBlank()) {
                    turns.add(new ChatMessageTurn(t.role(), t.text()));
                }
            }
        }

        ChatTextResult result = geminiClient.generateChatReply(systemPrompt, turns, request.message());
        if (result.success() && result.reply() != null && !result.reply().isBlank()) {
            return new ChatResponse(
                result.reply(),
                true,
                buildSuggestions(request.message())
            );
        }

        return new ChatResponse(
            buildFallbackReply(user, pref, weekTotal, request.message()),
            false,
            buildSuggestions(request.message())
        );
    }

    private User getAuthenticatedUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || auth.getName() == null) {
            throw new BadCredentialsException("No authenticated user in security context");
        }
        String email = auth.getName().trim().toLowerCase(Locale.ROOT);
        return userRepository.findByEmail(email)
            .orElseThrow(() -> new ResourceNotFoundException("Authenticated user not found"));
    }

    private BigDecimal resolveWeekTotal(Long userId) {
        ActivityLogRepository repo = activityLogRepositoryProvider != null
            ? activityLogRepositoryProvider.getIfAvailable()
            : null;
        if (repo == null) {
            return BigDecimal.ZERO;
        }
        LocalDate today = LocalDate.now();
        BigDecimal total = BigDecimal.ZERO;
        for (int i = 0; i < 7; i++) {
            BigDecimal daySum = repo.sumEmissionsByUserIdAndDate(userId, today.minusDays(i));
            if (daySum != null) {
                total = total.add(daySum);
            }
        }
        return total.setScale(2, RoundingMode.HALF_UP);
    }

    private String resolveDetailedSummary(Long userId) {
        ActivityLogRepository repo = activityLogRepositoryProvider != null
            ? activityLogRepositoryProvider.getIfAvailable()
            : null;
        if (repo == null) {
            return "No activity logs available.";
        }
        LocalDate today = LocalDate.now();
        List<ActivityLog> recent = repo.findByUserIdAndLogDateBetweenOrderByLogDateAscIdAsc(
            userId, today.minusDays(90), today
        );
        if (recent == null || recent.isEmpty()) {
            return "No logged activities in the last 90 days.";
        }
        java.util.Map<String, BigDecimal> byCategory = new java.util.LinkedHashMap<>();
        java.util.Map<String, BigDecimal> byMonth = new java.util.LinkedHashMap<>();
        for (ActivityLog log : recent) {
            String cat = log.getCategory() != null ? log.getCategory().name() : "OTHER";
            BigDecimal kg = log.getEmissionKgCo2e() != null ? log.getEmissionKgCo2e() : BigDecimal.ZERO;
            byCategory.merge(cat, kg, BigDecimal::add);
            String ym = log.getLogDate() != null ? log.getLogDate().toString().substring(0, 7) : "unknown";
            byMonth.merge(ym, kg, BigDecimal::add);
        }
        return "90-day category totals (kg CO2e): " + byCategory + ". Monthly totals (kg CO2e): " + byMonth + ".";
    }

    private String buildSystemPrompt(User user, UserPreference pref, BigDecimal weekTotal, String dataSummary) {
        StringBuilder sb = new StringBuilder();
        sb.append("You are Vayu Eco-Coach, a warm, practical sustainability and carbon footprint assistant inside the Vayu platform.\n");
        sb.append("Keep answers concise (2-5 short sentences or bullet points), factual, encouraging, and easy to read on mobile.\n");
        sb.append("Answer using ONLY the user's own logged Vayu data and Vayu's emission factors table below, and end with 'Source: Your Vayu activity logs & emission factors table'.\n");
        sb.append("Avoid em dashes and en dashes; use plain hyphens '-' or commas.\n");
        sb.append("Current user: ").append(user.getName()).append(" (role: ").append(user.getRole().name()).append(").\n");
        sb.append("Last 7 days logged emissions: ").append(weekTotal).append(" kg CO2e.\n");
        sb.append(dataSummary).append("\n");
        if (pref != null) {
            sb.append("User country: ").append(pref.getCountry() != null ? pref.getCountry() : "India")
              .append(", diet: ").append(pref.getDietType() != null ? pref.getDietType() : "Not set")
              .append(", primary transport: ").append(pref.getPrimaryTransport() != null ? pref.getPrimaryTransport() : "Not set")
              .append(".\n");
        }
        sb.append("Vayu features you can guide users to: Log Activity (text, voice log, or Gemini Photo Scan), Goals & Badges, Insights, Vayu Wrapped, Vayu City 3D, Eco-World 3D, Listen to Your Week, Future You 2035, Duels, and Tree Offsets.");
        return sb.toString();
    }

    private String buildFallbackReply(User user, UserPreference pref, BigDecimal weekTotal, String message) {
        String lower = message == null ? "" : message.toLowerCase(Locale.ROOT);
        if (lower.contains("photo") || lower.contains("image") || lower.contains("scan")) {
            return "You can use Gemini Photo Scan on the Log Activity page: upload or capture a photo of your transport, meal, or utility bill and Vayu estimates the emission factor and pre-fills or auto-logs it.";
        }
        if (lower.contains("goal") || lower.contains("badge")) {
            return "Head to Goals to set a daily or weekly CO2e target. When you reach a goal or unlock an eco-badge, Vayu celebrates it in-app and emails you a congratulations card.";
        }
        if (lower.contains("metro") || lower.contains("car") || lower.contains("commute") || lower.contains("transport")) {
            return "Switching a daily solo petrol car commute to metro or bus typically cuts per-km transport emissions by 60% to 80%. Check the Trip Planner to compare exact route CO2e before you travel.";
        }
        String transport = pref != null && pref.getPrimaryTransport() != null ? pref.getPrimaryTransport() : "your commute";
        return "Hi " + user.getName() + "! Over the last 7 days you have logged " + weekTotal
            + " kg CO2e. Focus on small daily wins around " + transport
            + ", plant-forward meals, and off-peak electricity use, or open Insights for your AI tips and 7-day report.";
    }

    private List<String> buildSuggestions(String message) {
        String lower = message == null ? "" : message.toLowerCase(Locale.ROOT);
        if (lower.contains("photo") || lower.contains("scan")) {
            return List.of(
                "How do I lower my weekly CO2e?",
                "How do goals and badges work?",
                "How do I export a monthly CSV?"
            );
        }
        return List.of(
            "How does Photo Scan work?",
            "Compare metro vs petrol car CO2e",
            "Help me set a realistic weekly goal"
        );
    }
}
