package com.sustainability.admin;

import com.sustainability.admin.controller.AdminAnalyticsController;
import com.sustainability.admin.dto.AdminPlatformAnalyticsResponse;
import com.sustainability.admin.service.AdminAnalyticsService;
import com.sustainability.analytics.dto.AnalyticsTotalsResponse;
import com.sustainability.analytics.dto.AnalyticsTrendResponse;
import com.sustainability.analytics.dto.PeriodCompareResponse;
import com.sustainability.auth.security.AuthEntryPoint;
import com.sustainability.auth.security.JwtAuthenticationFilter;
import com.sustainability.auth.security.JwtService;
import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.exception.GlobalExceptionHandler;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = AdminAnalyticsController.class)
@AutoConfigureMockMvc(addFilters = false)
@Import({GlobalExceptionHandler.class})
public class AdminAnalyticsControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private AdminAnalyticsService adminAnalyticsService;

    @MockitoBean
    private JwtService jwtService;

    @MockitoBean
    private JwtAuthenticationFilter jwtAuthenticationFilter;

    @MockitoBean
    private AuthEntryPoint authEntryPoint;

    @Test
    @WithMockUser(roles = "ADMIN")
    @DisplayName("GET /api/admin/analytics/summary returns combined platform analytics across all users")
    void getPlatformAnalyticsReturns200() throws Exception {
        LocalDate from = LocalDate.of(2026, 11, 1);
        LocalDate to = LocalDate.of(2026, 11, 26);

        AnalyticsTotalsResponse totals = new AnalyticsTotalsResponse(
            new BigDecimal("425.5000"),
            34L,
            Map.of(
                ActivityCategory.TRANSPORTATION, new BigDecimal("210.0000"),
                ActivityCategory.ELECTRICITY, new BigDecimal("120.5000"),
                ActivityCategory.FOOD, new BigDecimal("60.0000"),
                ActivityCategory.SHOPPING, new BigDecimal("35.0000")
            ),
            Map.of(
                ActivityCategory.TRANSPORTATION, new BigDecimal("49.35"),
                ActivityCategory.ELECTRICITY, new BigDecimal("28.32"),
                ActivityCategory.FOOD, new BigDecimal("14.10"),
                ActivityCategory.SHOPPING, new BigDecimal("8.23")
            ),
            new BigDecimal("16.3654"),
            new BigDecimal("2495.89"),
            new BigDecimal("0.17048"),
            "UK DESNZ",
            "2024"
        );

        AdminPlatformAnalyticsResponse response = new AdminPlatformAnalyticsResponse(
            from,
            to,
            18L,
            9L,
            totals,
            Map.of(
                ActivityCategory.TRANSPORTATION, 15L,
                ActivityCategory.ELECTRICITY, 9L,
                ActivityCategory.FOOD, 6L,
                ActivityCategory.SHOPPING, 4L
            ),
            new AnalyticsTrendResponse("DAILY", from, to, List.of()),
            new PeriodCompareResponse("MONTH", from, to, from.minusMonths(1), to.minusMonths(1),
                new BigDecimal("425.5000"), new BigDecimal("450.0000"), new BigDecimal("-24.5000"),
                new BigDecimal("-5.44"), Map.of()),
            List.of(
                new AdminPlatformAnalyticsResponse.TopActivityAggregateDto(
                    "CAR_PETROL",
                    "Petrol Car (Medium)",
                    ActivityCategory.TRANSPORTATION,
                    12L,
                    new BigDecimal("180.0000")
                )
            )
        );

        when(adminAnalyticsService.getPlatformAnalytics(any(), any(), any())).thenReturn(response);

        mockMvc.perform(get("/api/admin/analytics/summary"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.totalRegisteredUsers").value(18))
            .andExpect(jsonPath("$.activeContributors").value(9))
            .andExpect(jsonPath("$.totals.totalKgCo2e").value(425.5))
            .andExpect(jsonPath("$.categoryCounts.TRANSPORTATION").value(15))
            .andExpect(jsonPath("$.topActivities[0].displayName").value("Petrol Car (Medium)"));
    }
}
