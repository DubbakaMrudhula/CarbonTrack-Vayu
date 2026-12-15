package com.sustainability.chat;

import com.sustainability.activity.repository.ActivityLogRepository;
import com.sustainability.chat.dto.ChatDtos.ChatRequest;
import com.sustainability.chat.dto.ChatDtos.ChatResponse;
import com.sustainability.chat.dto.ChatDtos.ChatTurnDto;
import com.sustainability.chat.service.GeminiChatService;
import com.sustainability.common.RateLimiter;
import com.sustainability.recommendation.service.GeminiRecommendationClient;
import com.sustainability.recommendation.service.GeminiRecommendationClient.ChatTextResult;
import com.sustainability.user.entity.Role;
import com.sustainability.user.entity.User;
import com.sustainability.user.entity.UserPreference;
import com.sustainability.user.repository.UserPreferenceRepository;
import com.sustainability.user.repository.UserRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class GeminiChatServiceTest {

    private GeminiRecommendationClient geminiClient;
    private UserRepository userRepository;
    private UserPreferenceRepository prefRepository;
    private ActivityLogRepository activityLogRepository;
    private RateLimiter rateLimiter;
    private GeminiChatService service;

    @SuppressWarnings("unchecked")
    @BeforeEach
    void setUp() {
        geminiClient = mock(GeminiRecommendationClient.class);
        userRepository = mock(UserRepository.class);
        prefRepository = mock(UserPreferenceRepository.class);
        activityLogRepository = mock(ActivityLogRepository.class);
        rateLimiter = mock(RateLimiter.class);

        ObjectProvider<ActivityLogRepository> activityProvider = mock(ObjectProvider.class);
        when(activityProvider.getIfAvailable()).thenReturn(activityLogRepository);

        User user = User.builder().id(11L).email("asha@vayu.test").name("Asha").role(Role.USER).build();
        UserPreference pref = UserPreference.builder().user(user).country("India").dietType("VEGETARIAN").primaryTransport("METRO").build();

        when(userRepository.findByEmail("asha@vayu.test")).thenReturn(Optional.of(user));
        when(prefRepository.findByUserId(11L)).thenReturn(Optional.of(pref));
        when(activityLogRepository.sumEmissionsByUserIdAndDate(any(), any())).thenReturn(new BigDecimal("2.00"));
        when(rateLimiter.allowRequest(anyString(), anyInt(), any())).thenReturn(true);

        SecurityContextHolder.getContext().setAuthentication(
            new UsernamePasswordAuthenticationToken("asha@vayu.test", "N/A")
        );

        service = new GeminiChatService(geminiClient, userRepository, prefRepository, activityProvider, rateLimiter);
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void returnsGeminiReplyWhenApiSucceeds() {
        when(geminiClient.generateChatReply(anyString(), anyList(), anyString()))
            .thenReturn(new ChatTextResult(true, "Try taking metro twice a week to save 3.2 kg CO2e.", null));

        ChatResponse resp = service.chat(new ChatRequest(
            "How do I cut commute emissions?",
            List.of(new ChatTurnDto("user", "Hi"))
        ));

        assertTrue(resp.aiPowered());
        assertEquals("Try taking metro twice a week to save 3.2 kg CO2e.", resp.reply());
        assertFalse(resp.suggestions().isEmpty());
    }

    @Test
    void returnsHelpfulFallbackWhenGeminiUnavailable() {
        when(geminiClient.generateChatReply(anyString(), anyList(), anyString()))
            .thenReturn(new ChatTextResult(false, null, "Gemini API key is not configured."));

        ChatResponse resp = service.chat(new ChatRequest("How does Photo Scan work?", List.of()));

        assertFalse(resp.aiPowered());
        assertTrue(resp.reply().contains("Gemini Photo Scan"));
    }
}
