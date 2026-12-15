package com.sustainability.recommendation.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sustainability.config.AppProperties;
import com.sustainability.recommendation.dto.AiRecommendationDto;
import com.sustainability.recommendation.dto.RecommendationItemDto;
import com.sustainability.user.entity.UserPreference;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Component
public class GeminiRecommendationClient {

    private static final Logger log = LoggerFactory.getLogger(GeminiRecommendationClient.class);
    private static final String DEFAULT_BASE_URL = "https://generativelanguage.googleapis.com/v1beta";
    private static final String DEFAULT_MODEL = "gemini-flash-lite-latest";

    public record GeminiResult(
        boolean success,
        String summary,
        List<AiRecommendationDto> recommendations,
        String errorMessage
    ) {}

    public record StructuredJsonResult(
        boolean success,
        JsonNode json,
        String errorMessage
    ) {}

    public record ChatMessageTurn(String role, String text) {}

    public record ChatTextResult(
        boolean success,
        String reply,
        String errorMessage
    ) {}

    private final AppProperties appProperties;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;

    public GeminiRecommendationClient(AppProperties appProperties, ObjectMapper objectMapper) {
        this.appProperties = appProperties;
        this.objectMapper = objectMapper;
        int timeoutMs = Math.max(5000, appProperties.getGemini().getTimeoutMs());
        this.httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofMillis(timeoutMs))
            .build();
    }

    public boolean isConfigured() {
        return !resolveApiKey().isEmpty();
    }

    private String resolveApiKey() {
        String configured = cleanValue(appProperties.getGemini().getApiKey());
        if (!configured.isEmpty()) {
            return configured;
        }
        String envVal = cleanValue(System.getenv("GEMINI_API_KEY"));
        if (!envVal.isEmpty()) {
            return envVal;
        }
        return readDotEnvValue("GEMINI_API_KEY");
    }

    private String resolveModel() {
        String dotEnvModel = readDotEnvValue("GEMINI_MODEL");
        if (!dotEnvModel.isEmpty()) {
            return dotEnvModel;
        }
        String configured = cleanValue(appProperties.getGemini().getModel());
        if (!configured.isEmpty()) {
            return configured;
        }
        return DEFAULT_MODEL;
    }

    private String cleanValue(String raw) {
        if (raw == null) return "";
        String trimmed = raw.trim();
        if ((trimmed.startsWith("\"") && trimmed.endsWith("\""))
            || (trimmed.startsWith("'") && trimmed.endsWith("'"))) {
            if (trimmed.length() >= 2) {
                trimmed = trimmed.substring(1, trimmed.length() - 1).trim();
            }
        }
        return trimmed;
    }

    private String readDotEnvValue(String targetKey) {
        List<Path> candidates = List.of(
            Path.of(".env"),
            Path.of("..", ".env")
        );
        for (Path path : candidates) {
            if (!Files.isRegularFile(path)) {
                continue;
            }
            try {
                String found = "";
                for (String line : Files.readAllLines(path, StandardCharsets.UTF_8)) {
                    String trimmed = line.trim();
                    if (trimmed.isEmpty() || trimmed.startsWith("#")) {
                        continue;
                    }
                    int eq = trimmed.indexOf('=');
                    if (eq <= 0) {
                        continue;
                    }
                    String key = trimmed.substring(0, eq).trim();
                    if (targetKey.equals(key)) {
                        String val = cleanValue(trimmed.substring(eq + 1));
                        if (!val.isEmpty()) {
                            found = val;
                        }
                    }
                }
                if (!found.isEmpty()) {
                    return found;
                }
            } catch (Exception ex) {
                log.debug("Could not read {}: {}", path, ex.getMessage());
            }
        }
        return "";
    }

    public GeminiResult generateRecommendations(
        int days,
        BigDecimal totalKgCo2e,
        Map<String, BigDecimal> categoryTotals,
        List<RecommendationItemDto> topItems,
        UserPreference preference
    ) {
        String prompt = buildPrompt(days, totalKgCo2e, categoryTotals, topItems, preference);
        StructuredJsonResult raw = generateJsonFromParts(
            List.of(Map.of("text", prompt)),
            0.4,
            "Gemini API key is not configured. Add GEMINI_API_KEY in .env or app.gemini.api-key in application.properties to enable AI recommendations.",
            "Showing standard rule-based tips."
        );
        if (!raw.success()) {
            return new GeminiResult(false, null, Collections.emptyList(), raw.errorMessage());
        }
        return parseRecommendationsNode(raw.json());
    }

    public StructuredJsonResult generateJsonFromParts(
        List<Map<String, Object>> parts,
        double temperature,
        String missingKeyMessage,
        String fallbackSuffix
    ) {
        String apiKey = resolveApiKey();
        if (apiKey.isEmpty()) {
            return new StructuredJsonResult(
                false,
                null,
                (missingKeyMessage != null && !missingKeyMessage.isBlank())
                    ? missingKeyMessage
                    : "Gemini API key is not configured. Add GEMINI_API_KEY in .env."
            );
        }

        String model = resolveModel();
        String baseUrl = cleanValue(appProperties.getGemini().getBaseUrl());
        if (baseUrl.isEmpty()) {
            baseUrl = DEFAULT_BASE_URL;
        }
        String trimmedBase = baseUrl.endsWith("/") ? baseUrl.substring(0, baseUrl.length() - 1) : baseUrl;

        try {
            Map<String, Object> requestBody = new LinkedHashMap<>();
            requestBody.put("contents", List.of(
                Map.of(
                    "role", "user",
                    "parts", parts
                )
            ));
            requestBody.put("generationConfig", Map.of(
                "temperature", temperature,
                "responseMimeType", "application/json"
            ));

            String jsonPayload = objectMapper.writeValueAsString(requestBody);
            HttpResponse<String> response = sendGenerateRequest(trimmedBase, model, apiKey, jsonPayload);

            // If configured model is deprecated or unavailable (404), retry once with default fallback model
            if (response.statusCode() == 404 && !DEFAULT_MODEL.equalsIgnoreCase(model)) {
                log.info("Gemini model '{}' returned 404; retrying with fallback model '{}'", model, DEFAULT_MODEL);
                response = sendGenerateRequest(trimmedBase, DEFAULT_MODEL, apiKey, jsonPayload);
            }

            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                log.warn("Gemini API returned HTTP status {} for model {}", response.statusCode(), model);
                String detail = extractApiError(response.body());
                return new StructuredJsonResult(
                    false,
                    null,
                    "Gemini API request failed (HTTP " + response.statusCode() + ")" + (detail != null ? ": " + detail : ".")
                );
            }

            JsonNode parsed = extractJsonFromGeminiBody(response.body());
            if (parsed == null) {
                return new StructuredJsonResult(false, null, "Could not parse Gemini response." + suffixPart(fallbackSuffix));
            }
            return new StructuredJsonResult(true, parsed, null);
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            log.warn("Gemini API call was interrupted: {}", ex.getMessage());
            return new StructuredJsonResult(false, null, "Gemini request was interrupted." + suffixPart(fallbackSuffix));
        } catch (Exception ex) {
            log.warn("Gemini API call failed: {}", ex.getMessage());
            return new StructuredJsonResult(false, null, "Could not reach Gemini API right now." + suffixPart(fallbackSuffix));
        }
    }

    public ChatTextResult generateChatReply(
        String systemInstruction,
        List<ChatMessageTurn> history,
        String userMessage
    ) {
        String apiKey = resolveApiKey();
        if (apiKey.isEmpty()) {
            return new ChatTextResult(false, null, "Gemini API key is not configured.");
        }

        String model = resolveModel();
        String baseUrl = cleanValue(appProperties.getGemini().getBaseUrl());
        if (baseUrl.isEmpty()) {
            baseUrl = DEFAULT_BASE_URL;
        }
        String trimmedBase = baseUrl.endsWith("/") ? baseUrl.substring(0, baseUrl.length() - 1) : baseUrl;

        try {
            List<Map<String, Object>> contents = new ArrayList<>();
            if (history != null) {
                int start = Math.max(0, history.size() - 10);
                for (int i = start; i < history.size(); i++) {
                    ChatMessageTurn turn = history.get(i);
                    if (turn == null || turn.text() == null || turn.text().isBlank()) continue;
                    String role = "model".equalsIgnoreCase(turn.role()) || "assistant".equalsIgnoreCase(turn.role())
                        ? "model"
                        : "user";
                    contents.add(Map.of(
                        "role", role,
                        "parts", List.of(Map.of("text", turn.text().trim()))
                    ));
                }
            }
            contents.add(Map.of(
                "role", "user",
                "parts", List.of(Map.of("text", userMessage.trim()))
            ));

            Map<String, Object> requestBody = new LinkedHashMap<>();
            if (systemInstruction != null && !systemInstruction.isBlank()) {
                requestBody.put("systemInstruction", Map.of(
                    "parts", List.of(Map.of("text", systemInstruction))
                ));
            }
            requestBody.put("contents", contents);
            requestBody.put("generationConfig", Map.of(
                "temperature", 0.5,
                "maxOutputTokens", 700
            ));

            String jsonPayload = objectMapper.writeValueAsString(requestBody);
            HttpResponse<String> response = sendGenerateRequest(trimmedBase, model, apiKey, jsonPayload);
            if (response.statusCode() == 404 && !DEFAULT_MODEL.equalsIgnoreCase(model)) {
                response = sendGenerateRequest(trimmedBase, DEFAULT_MODEL, apiKey, jsonPayload);
            }
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                String detail = extractApiError(response.body());
                return new ChatTextResult(false, null, "Gemini API failed (HTTP " + response.statusCode() + ")" + (detail != null ? ": " + detail : "."));
            }

            String text = extractPlainTextFromGeminiBody(response.body());
            if (text == null || text.isBlank()) {
                return new ChatTextResult(false, null, "Gemini returned an empty reply.");
            }
            return new ChatTextResult(true, text.trim(), null);
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            return new ChatTextResult(false, null, "Gemini chat request was interrupted.");
        } catch (Exception ex) {
            log.warn("Gemini chat request failed: {}", ex.getMessage());
            return new ChatTextResult(false, null, "Could not reach Gemini API right now.");
        }
    }

    private String extractPlainTextFromGeminiBody(String rawBody) {
        try {
            JsonNode root = objectMapper.readTree(rawBody);
            JsonNode candidates = root.path("candidates");
            if (!candidates.isArray() || candidates.isEmpty()) {
                return null;
            }
            JsonNode parts = candidates.get(0).path("content").path("parts");
            if (!parts.isArray()) {
                return null;
            }
            for (JsonNode part : parts) {
                if (part.path("thought").asBoolean(false)) {
                    continue;
                }
                String text = part.path("text").asText("");
                if (!text.isBlank()) {
                    return text;
                }
            }
            return null;
        } catch (Exception ex) {
            return null;
        }
    }

    private String suffixPart(String suffix) {
        return (suffix != null && !suffix.isBlank()) ? " " + suffix.trim() : "";
    }

    private HttpResponse<String> sendGenerateRequest(
        String trimmedBase,
        String model,
        String apiKey,
        String jsonPayload
    ) throws Exception {
        String endpoint = trimmedBase + "/models/" + model + ":generateContent";
        int timeoutMs = Math.max(5000, appProperties.getGemini().getTimeoutMs());

        HttpRequest request = HttpRequest.newBuilder()
            .uri(URI.create(endpoint))
            .timeout(Duration.ofMillis(timeoutMs))
            .header("Content-Type", "application/json")
            .header("x-goog-api-key", apiKey)
            .POST(HttpRequest.BodyPublishers.ofString(jsonPayload))
            .build();

        return httpClient.send(request, HttpResponse.BodyHandlers.ofString());
    }

    private String buildPrompt(
        int days,
        BigDecimal totalKgCo2e,
        Map<String, BigDecimal> categoryTotals,
        List<RecommendationItemDto> topItems,
        UserPreference preference
    ) {
        StringBuilder sb = new StringBuilder();
        sb.append("You are Vayu, an expert personal carbon footprint advisor.\n");
        sb.append("Analyze the user's real carbon ledger below and provide practical, personalized recommendations.\n");
        sb.append("Keep language concise, factual, encouraging, and grounded strictly in the user's logged data.\n");
        sb.append("Do not use emojis or markdown formatting in text fields.\n\n");

        sb.append("USER CARBON LEDGER (Past ").append(days).append(" days):\n");
        sb.append("Total emissions: ").append(totalKgCo2e.setScale(2, RoundingMode.HALF_UP)).append(" kg CO2e\n");

        sb.append("Category breakdown:\n");
        for (Map.Entry<String, BigDecimal> entry : categoryTotals.entrySet()) {
            sb.append("* ").append(entry.getKey()).append(": ")
              .append(entry.getValue().setScale(2, RoundingMode.HALF_UP)).append(" kg CO2e\n");
        }

        sb.append("Top logged activities:\n");
        for (RecommendationItemDto item : topItems) {
            sb.append("* ").append(item.displayName())
              .append(" (").append(item.activityType()).append(", ").append(item.category()).append("): ")
              .append(item.totalKgCo2e().setScale(2, RoundingMode.HALF_UP)).append(" kg CO2e (")
              .append(item.share()).append("% of total)\n");
        }

        if (preference != null) {
            sb.append("User profile context:\n");
            sb.append("* Country: ").append(safe(preference.getCountry(), "India")).append("\n");
            if (preference.getRegion() != null && !preference.getRegion().isBlank()) {
                sb.append("* Region: ").append(preference.getRegion()).append("\n");
            }
            sb.append("* Diet type: ").append(safe(preference.getDietType(), "Not specified")).append("\n");
            sb.append("* Primary transport: ").append(safe(preference.getPrimaryTransport(), "Not specified")).append("\n");
            sb.append("* Household size: ").append(preference.getHouseholdSize() != null ? preference.getHouseholdSize() : 1).append("\n");
            if (preference.getWeeklyTargetKg() != null) {
                sb.append("* Weekly target: ").append(preference.getWeeklyTargetKg()).append(" kg CO2e\n");
            }
        }

        sb.append("\nReturn ONLY a valid JSON object matching this exact schema:\n");
        sb.append("{\n");
        sb.append("  \"summary\": \"A concise 1 to 2 sentence summary of the user's emissions pattern over the past ")
          .append(days).append(" days.\",\n");
        sb.append("  \"recommendations\": [\n");
        sb.append("    {\n");
        sb.append("      \"title\": \"Short actionable headline (under 70 characters)\",\n");
        sb.append("      \"category\": \"TRANSPORTATION | ELECTRICITY | FOOD | SHOPPING | GENERAL\",\n");
        sb.append("      \"activityType\": \"Matching activityType code or GENERAL\",\n");
        sb.append("      \"advice\": \"Specific 2 to 3 sentence action step referencing the user's logged footprint and practical local alternatives.\",\n");
        sb.append("      \"estimatedSavingKgCo2e\": 4.5,\n");
        sb.append("      \"difficulty\": \"EASY | MEDIUM | HIGH\"\n");
        sb.append("    }\n");
        sb.append("  ]\n");
        sb.append("}\n");
        sb.append("Provide between 3 and 4 high-impact recommendations ordered by highest impact first.\n");
        return sb.toString();
    }

    private JsonNode extractJsonFromGeminiBody(String rawBody) {
        try {
            JsonNode root = objectMapper.readTree(rawBody);
            JsonNode candidates = root.path("candidates");
            if (!candidates.isArray() || candidates.isEmpty()) {
                return null;
            }

            JsonNode parts = candidates.get(0).path("content").path("parts");
            String text = "";
            if (parts.isArray()) {
                for (JsonNode part : parts) {
                    if (part.path("thought").asBoolean(false)) {
                        continue;
                    }
                    String candidateText = part.path("text").asText("");
                    if (!candidateText.isBlank()) {
                        text = candidateText;
                        break;
                    }
                }
            }

            String cleanedJson = stripCodeFences(text);
            if (cleanedJson.isEmpty()) {
                return null;
            }

            return objectMapper.readTree(cleanedJson);
        } catch (Exception ex) {
            log.warn("Failed to parse Gemini JSON response: {}", ex.getMessage());
            return null;
        }
    }

    private GeminiResult parseRecommendationsNode(JsonNode parsed) {
        try {
            String summary = sanitizeText(parsed.path("summary").asText(null));

            List<AiRecommendationDto> list = new ArrayList<>();
            JsonNode recsNode = parsed.path("recommendations");
            if (recsNode.isArray()) {
                for (JsonNode node : recsNode) {
                    String title = sanitizeText(node.path("title").asText(""));
                    String advice = sanitizeText(node.path("advice").asText(""));
                    if (title.isEmpty() || advice.isEmpty()) {
                        continue;
                    }
                    String category = normalizeCategory(node.path("category").asText("GENERAL"));
                    String activityType = node.path("activityType").asText("GENERAL").trim();
                    if (activityType.isEmpty()) {
                        activityType = "GENERAL";
                    }
                    BigDecimal saving = null;
                    JsonNode savingNode = node.path("estimatedSavingKgCo2e");
                    if (savingNode != null && savingNode.isNumber()) {
                        BigDecimal val = savingNode.decimalValue();
                        if (val.compareTo(BigDecimal.ZERO) > 0) {
                            saving = val.setScale(2, RoundingMode.HALF_UP);
                        }
                    }
                    String difficulty = normalizeDifficulty(node.path("difficulty").asText("MEDIUM"));

                    list.add(new AiRecommendationDto(
                        title,
                        category,
                        activityType,
                        advice,
                        saving,
                        difficulty
                    ));
                }
            }

            if (list.isEmpty()) {
                return new GeminiResult(false, summary, Collections.emptyList(), "Gemini did not return structured recommendations. Showing standard rule-based tips.");
            }

            return new GeminiResult(true, summary, list, null);
        } catch (Exception ex) {
            log.warn("Failed to parse Gemini JSON response: {}", ex.getMessage());
            return new GeminiResult(false, null, Collections.emptyList(), "Could not parse Gemini response. Showing standard rule-based tips.");
        }
    }

    private String stripCodeFences(String text) {
        if (text == null) return "";
        String trimmed = text.trim();
        if (trimmed.startsWith("```")) {
            int firstNewline = trimmed.indexOf('\n');
            if (firstNewline > 0) {
                trimmed = trimmed.substring(firstNewline + 1);
            }
            if (trimmed.endsWith("```")) {
                trimmed = trimmed.substring(0, trimmed.length() - 3);
            }
        }
        return trimmed.trim();
    }

    private String sanitizeText(String value) {
        if (value == null) return "";
        return value.replace('\u2014', ',')
            .replace('\u2013', ',')
            .trim();
    }

    private String normalizeCategory(String raw) {
        if (raw == null) return "GENERAL";
        String upper = raw.trim().toUpperCase(Locale.ROOT);
        return switch (upper) {
            case "TRANSPORTATION", "ELECTRICITY", "FOOD", "SHOPPING", "GENERAL" -> upper;
            default -> "GENERAL";
        };
    }

    private String normalizeDifficulty(String raw) {
        if (raw == null) return "MEDIUM";
        String upper = raw.trim().toUpperCase(Locale.ROOT);
        return switch (upper) {
            case "EASY", "MEDIUM", "HIGH" -> upper;
            default -> "MEDIUM";
        };
    }

    private String extractApiError(String body) {
        try {
            JsonNode root = objectMapper.readTree(body);
            String msg = root.path("error").path("message").asText("");
            return msg.isBlank() ? null : msg;
        } catch (Exception ignored) {
            return null;
        }
    }

    private String safe(String val, String fallback) {
        return (val != null && !val.isBlank()) ? val : fallback;
    }
}
