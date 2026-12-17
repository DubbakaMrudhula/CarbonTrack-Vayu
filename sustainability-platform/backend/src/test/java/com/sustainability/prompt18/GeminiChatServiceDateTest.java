package com.sustainability.prompt18;

import com.sustainability.activity.entity.ActivityLog;
import com.sustainability.activity.repository.ActivityLogRepository;
import com.sustainability.chat.dto.ChatDtos.ChatRequest;
import com.sustainability.chat.dto.ChatDtos.ChatResponse;
import com.sustainability.chat.service.GeminiChatService;
import com.sustainability.common.RateLimiter;
import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.recommendation.service.GeminiRecommendationClient;
import com.sustainability.recommendation.service.GeminiRecommendationClient.ChatTextResult;
import com.sustainability.user.entity.Role;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserPreferenceRepository;
import com.sustainability.user.repository.UserRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class GeminiChatServiceDateTest {

    private ActivityLogRepository activityLogRepository;
    private GeminiChatService chatService;

    @SuppressWarnings("unchecked")
    @BeforeEach
    void setUp() {
        UserRepository userRepository = mock(UserRepository.class);
        UserPreferenceRepository prefRepository = mock(UserPreferenceRepository.class);
        activityLogRepository = mock(ActivityLogRepository.class);
        GeminiRecommendationClient geminiClient = mock(GeminiRecommendationClient.class);
        RateLimiter rateLimiter = mock(RateLimiter.class);

        User alice = User.builder().id(1L).name("Alice").email("alice@vayu.test").role(Role.USER).build();
        when(userRepository.findByEmail("alice@vayu.test")).thenReturn(Optional.of(alice));
        when(prefRepository.findByUserId(1L)).thenReturn(Optional.empty());
        when(rateLimiter.allowRequest(anyString(), anyInt(), any(Duration.class))).thenReturn(true);
        when(geminiClient.generateChatReply(anyString(), any(), anyString()))
            .thenReturn(new ChatTextResult(false, null, "Not configured"));

        ObjectProvider<ActivityLogRepository> repoProvider = mock(ObjectProvider.class);
        when(repoProvider.getIfAvailable()).thenReturn(activityLogRepository);

        chatService = new GeminiChatService(geminiClient, userRepository, prefRepository, repoProvider, rateLimiter);
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void respondsWithExactDateLogsWhenUserAsksAboutSpecificDate() {
        LocalDate target = LocalDate.of(2026, 12, 6);
        ActivityLog log = ActivityLog.builder()
            .id(10L)
            .category(ActivityCategory.TRANSPORTATION)
            .activityType("CAR_PETROL")
            .emissionKgCo2e(BigDecimal.valueOf(8.45))
            .logDate(target)
            .build();
        when(activityLogRepository.findByUserIdAndLogDateBetweenOrderByLogDateAscIdAsc(1L, target, target))
            .thenReturn(List.of(log));

        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken("alice@vayu.test", "N/A"));

        ChatResponse res = chatService.chat(new ChatRequest("What did I log on 2026-12-06?", List.of()));
        assertTrue(res.reply().contains("2026-12-06"));
        assertTrue(res.reply().contains("8.45 kg CO2e"));
        assertTrue(res.reply().contains("CAR_PETROL"));
    }
}
