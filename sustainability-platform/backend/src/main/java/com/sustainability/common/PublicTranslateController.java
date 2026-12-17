package com.sustainability.common;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sustainability.recommendation.service.GeminiRecommendationClient;
import com.sustainability.recommendation.service.GeminiRecommendationClient.ChatTextResult;
import org.springframework.http.ResponseEntity;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/public/translate")
public class PublicTranslateController {

    private final GeminiRecommendationClient geminiClient;
    private final ObjectMapper objectMapper;

    public PublicTranslateController(GeminiRecommendationClient geminiClient, ObjectMapper objectMapper) {
        this.geminiClient = geminiClient;
        this.objectMapper = objectMapper;
    }

    public record TranslateRequest(String targetLanguage, List<String> phrases) {}

    @PostMapping
    public ResponseEntity<Map<String, String>> translatePhrases(@RequestBody TranslateRequest request) {
        if (request == null || !StringUtils.hasText(request.targetLanguage())
            || request.phrases() == null || request.phrases().isEmpty()) {
            return ResponseEntity.ok(Map.of());
        }
        String lang = request.targetLanguage().trim();
        if ("en".equalsIgnoreCase(lang) || !geminiClient.isConfigured()) {
            return ResponseEntity.ok(Map.of());
        }

        List<String> batch = request.phrases().stream()
            .filter(StringUtils::hasText)
            .map(String::trim)
            .distinct()
            .limit(40)
            .toList();
        if (batch.isEmpty()) {
            return ResponseEntity.ok(Map.of());
        }

        try {
            String jsonInput = objectMapper.writeValueAsString(batch);
            String systemPrompt = "You are a precise UI translator. Translate each English string in the JSON array into language code '"
                + lang + "'. Return ONLY a valid JSON object mapping each original English string to its translated string. Keep numbers, units (kg, CO2e, km), and brand name 'Vayu' intact.";
            ChatTextResult res = geminiClient.generateChatReply(systemPrompt, List.of(), jsonInput);
            if (!res.success() || !StringUtils.hasText(res.reply())) {
                return ResponseEntity.ok(Map.of());
            }
            String raw = res.reply().trim();
            if (raw.startsWith("```")) {
                raw = raw.replaceAll("^```[a-zA-Z]*\\s*", "").replaceAll("\\s*```$", "").trim();
            }
            Map<String, String> parsed = objectMapper.readValue(raw, new TypeReference<>() {});
            Map<String, String> clean = new LinkedHashMap<>();
            for (String src : batch) {
                String dst = parsed.get(src);
                if (StringUtils.hasText(dst)) {
                    clean.put(src, dst.trim());
                }
            }
            return ResponseEntity.ok(clean);
        } catch (Exception ex) {
            return ResponseEntity.ok(Map.of());
        }
    }
}
