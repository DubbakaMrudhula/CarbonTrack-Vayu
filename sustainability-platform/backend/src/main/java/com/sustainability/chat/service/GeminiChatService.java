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
import java.time.Month;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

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
        DateQueryContext dateCtx = extractRequestedDateRange(request.message());
        String dateSpecificSummary = dateCtx != null ? resolveDateSpecificSummary(user.getId(), dateCtx) : null;
        String systemPrompt = buildSystemPrompt(user, pref, weekTotal, dataSummary, dateSpecificSummary);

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
            buildFallbackReply(user, pref, weekTotal, dateSpecificSummary, request.message()),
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

    private record DateQueryContext(LocalDate from, LocalDate to, String label) {}

    private static final Pattern ISO_DATE_PATTERN = Pattern.compile("\\b(20\\d{2})-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])\\b");
    private static final Pattern DMY_DATE_PATTERN = Pattern.compile("\\b(0?[1-9]|[12]\\d|3[01])[/-](0?[1-9]|1[0-2])[/-](20\\d{2})\\b");
    private static final Pattern ISO_MONTH_PATTERN = Pattern.compile("\\b(20\\d{2})-(0[1-9]|1[0-2])\\b");
    private static final Map<String, Month> MONTH_KEYWORDS = Map.ofEntries(
        Map.entry("january", Month.JANUARY), Map.entry("jan", Month.JANUARY),
        Map.entry("february", Month.FEBRUARY), Map.entry("feb", Month.FEBRUARY),
        Map.entry("march", Month.MARCH), Map.entry("mar", Month.MARCH),
        Map.entry("april", Month.APRIL), Map.entry("apr", Month.APRIL),
        Map.entry("may", Month.MAY),
        Map.entry("june", Month.JUNE), Map.entry("jun", Month.JUNE),
        Map.entry("july", Month.JULY), Map.entry("jul", Month.JULY),
        Map.entry("august", Month.AUGUST), Map.entry("aug", Month.AUGUST),
        Map.entry("september", Month.SEPTEMBER), Map.entry("sep", Month.SEPTEMBER), Map.entry("sept", Month.SEPTEMBER),
        Map.entry("october", Month.OCTOBER), Map.entry("oct", Month.OCTOBER),
        Map.entry("november", Month.NOVEMBER), Map.entry("nov", Month.NOVEMBER),
        Map.entry("december", Month.DECEMBER), Map.entry("dec", Month.DECEMBER)
    );

    private DateQueryContext extractRequestedDateRange(String message) {
        if (message == null || message.isBlank()) return null;
        String trimmed = message.trim();
        String lower = trimmed.toLowerCase(Locale.ROOT);

        Matcher iso = ISO_DATE_PATTERN.matcher(trimmed);
        if (iso.find()) {
            LocalDate d = LocalDate.of(Integer.parseInt(iso.group(1)), Integer.parseInt(iso.group(2)), Integer.parseInt(iso.group(3)));
            return new DateQueryContext(d, d, d.toString());
        }

        Matcher dmy = DMY_DATE_PATTERN.matcher(trimmed);
        if (dmy.find()) {
            LocalDate d = LocalDate.of(Integer.parseInt(dmy.group(3)), Integer.parseInt(dmy.group(2)), Integer.parseInt(dmy.group(1)));
            return new DateQueryContext(d, d, d.toString());
        }

        Matcher ymMatch = ISO_MONTH_PATTERN.matcher(trimmed);
        if (ymMatch.find()) {
            YearMonth ym = YearMonth.of(Integer.parseInt(ymMatch.group(1)), Integer.parseInt(ymMatch.group(2)));
            return new DateQueryContext(ym.atDay(1), ym.atEndOfMonth(), ym.toString());
        }

        if (lower.contains("yesterday")) {
            LocalDate d = LocalDate.now().minusDays(1);
            return new DateQueryContext(d, d, "yesterday (" + d + ")");
        }
        if (lower.contains("today")) {
            LocalDate d = LocalDate.now();
            return new DateQueryContext(d, d, "today (" + d + ")");
        }

        for (Map.Entry<String, Month> entry : MONTH_KEYWORDS.entrySet()) {
            Pattern p = Pattern.compile("\\b" + entry.getKey() + "\\b");
            if (p.matcher(lower).find()) {
                int year = LocalDate.now().getYear();
                Matcher yr = Pattern.compile("\\b(20\\d{2})\\b").matcher(lower);
                if (yr.find()) {
                    year = Integer.parseInt(yr.group(1));
                }
                Matcher dayAfter = Pattern.compile("\\b" + entry.getKey() + "\\s+(\\d{1,2})\\b").matcher(lower);
                Matcher dayBefore = Pattern.compile("\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?" + entry.getKey() + "\\b").matcher(lower);
                Integer day = null;
                if (dayAfter.find()) {
                    day = Integer.parseInt(dayAfter.group(1));
                } else if (dayBefore.find()) {
                    day = Integer.parseInt(dayBefore.group(1));
                }
                YearMonth ym = YearMonth.of(year, entry.getValue());
                if (day != null && day >= 1 && day <= ym.lengthOfMonth()) {
                    LocalDate d = ym.atDay(day);
                    return new DateQueryContext(d, d, d.toString());
                }
                return new DateQueryContext(ym.atDay(1), ym.atEndOfMonth(), ym.toString());
            }
        }
        return null;
    }

    private String resolveDateSpecificSummary(Long userId, DateQueryContext ctx) {
        ActivityLogRepository repo = activityLogRepositoryProvider != null
            ? activityLogRepositoryProvider.getIfAvailable()
            : null;
        if (repo == null) {
            return "No activity logs available for " + ctx.label() + ".";
        }
        List<ActivityLog> logs = repo.findByUserIdAndLogDateBetweenOrderByLogDateAscIdAsc(userId, ctx.from(), ctx.to());
        if (logs == null || logs.isEmpty()) {
            return "For " + ctx.label() + ", you have 0 logged activities (0.00 kg CO2e).";
        }
        BigDecimal total = BigDecimal.ZERO;
        Map<String, BigDecimal> byCat = new LinkedHashMap<>();
        List<String> topItems = new ArrayList<>();
        for (ActivityLog log : logs) {
            BigDecimal kg = log.getEmissionKgCo2e() != null ? log.getEmissionKgCo2e() : BigDecimal.ZERO;
            total = total.add(kg);
            String cat = log.getCategory() != null ? log.getCategory().name() : "OTHER";
            byCat.merge(cat, kg, BigDecimal::add);
            if (topItems.size() < 5) {
                topItems.add(log.getActivityType() + " (" + kg.setScale(2, RoundingMode.HALF_UP) + " kg)");
            }
        }
        return "For " + ctx.label() + ", you logged " + logs.size() + " activities totaling "
            + total.setScale(2, RoundingMode.HALF_UP) + " kg CO2e. Category breakdown: " + byCat
            + ". Entries: " + String.join(", ", topItems)
            + ". Source: Your Vayu activity logs & emission factors table.";
    }

    private String buildSystemPrompt(User user, UserPreference pref, BigDecimal weekTotal, String dataSummary, String dateSpecificSummary) {
        StringBuilder sb = new StringBuilder();
        sb.append("You are Vayu Eco-Coach, a warm, practical sustainability and carbon footprint assistant inside the Vayu platform.\n");
        sb.append("Keep answers concise (2-5 short sentences or bullet points), factual, encouraging, and easy to read on mobile.\n");
        sb.append("Answer using ONLY the user's own logged Vayu data and Vayu's emission factors table below, and end with 'Source: Your Vayu activity logs & emission factors table'.\n");
        sb.append("Avoid em dashes and en dashes; use plain hyphens '-' or commas.\n");
        sb.append("Current user: ").append(user.getName()).append(" (role: ").append(user.getRole().name()).append(").\n");
        sb.append("Last 7 days logged emissions: ").append(weekTotal).append(" kg CO2e.\n");
        sb.append(dataSummary).append("\n");
        if (dateSpecificSummary != null) {
            sb.append("SPECIFIC REQUESTED DATE DATA (prioritize this in your answer): ").append(dateSpecificSummary).append("\n");
        }
        if (pref != null) {
            sb.append("User country: ").append(pref.getCountry() != null ? pref.getCountry() : "India")
              .append(", diet: ").append(pref.getDietType() != null ? pref.getDietType() : "Not set")
              .append(", primary transport: ").append(pref.getPrimaryTransport() != null ? pref.getPrimaryTransport() : "Not set")
              .append(".\n");
        }
        sb.append("Vayu features you can guide users to: Log Activity (text, voice log, or Gemini Photo Scan), Goals & Badges, Insights, Vayu Wrapped, Vayu City 3D, Eco-World 3D, Listen to Your Week, Future You 2035, Duels, and Tree Offsets.");
        return sb.toString();
    }

    private String buildFallbackReply(User user, UserPreference pref, BigDecimal weekTotal, String dateSpecificSummary, String message) {
        if (dateSpecificSummary != null) {
            return dateSpecificSummary;
        }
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
