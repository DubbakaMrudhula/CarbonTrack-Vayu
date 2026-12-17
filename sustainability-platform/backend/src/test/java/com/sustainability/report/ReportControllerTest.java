package com.sustainability.report;

import com.sustainability.auth.security.AuthEntryPoint;
import com.sustainability.auth.security.CustomAccessDeniedHandler;
import com.sustainability.auth.security.CustomUserDetails;
import com.sustainability.auth.security.CustomUserDetailsService;
import com.sustainability.auth.security.JwtAuthenticationFilter;
import com.sustainability.auth.security.JwtService;
import com.sustainability.config.AppProperties;
import com.sustainability.config.CorsConfig;
import com.sustainability.config.SecurityConfig;
import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.exception.GlobalExceptionHandler;
import com.sustainability.report.controller.ReportController;
import com.sustainability.report.dto.MonthlyReportData;
import com.sustainability.report.service.MonthlyReportService;
import com.sustainability.report.service.PdfReportRenderer;
import com.sustainability.user.entity.Role;
import com.sustainability.user.entity.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = ReportController.class)
@Import({
    SecurityConfig.class,
    CorsConfig.class,
    AppProperties.class,
    JwtService.class,
    JwtAuthenticationFilter.class,
    AuthEntryPoint.class,
    CustomAccessDeniedHandler.class,
    GlobalExceptionHandler.class
})
@TestPropertySource(properties = {
    "app.cors.allowed-origins=http://localhost:5173",
    "app.jwt.secret=test_environment_secret_key_must_be_at_least_256_bits_long_for_vayu_test_suite_2026",
    "app.jwt.expiration-ms=3600000"
})
class ReportControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @MockitoBean
    private CustomUserDetailsService customUserDetailsService;

    @MockitoBean
    private MonthlyReportService monthlyReportService;

    private String userToken;

    @BeforeEach
    void setUp() {
        User user = User.builder()
            .id(2L)
            .name("Asha Sharma")
            .email("asha@vayu.test")
            .passwordHash("hashed")
            .role(Role.USER)
            .enabled(true)
            .build();
        when(customUserDetailsService.loadUserByUsername("asha@vayu.test"))
            .thenReturn(new CustomUserDetails(user));
        userToken = jwtService.generateToken("asha@vayu.test", Role.USER);
    }

    @Test
    void returnsValidNonEmptyPdfWithAttachmentHeaders() throws Exception {
        PdfReportRenderer renderer = new PdfReportRenderer();
        MonthlyReportData data = new MonthlyReportData(
            "Asha Sharma",
            YearMonth.of(2026, 10),
            LocalDate.of(2026, 11, 18),
            new BigDecimal("42.50"),
            10L,
            new BigDecimal("1.37"),
            new BigDecimal("45.00"),
            new BigDecimal("-5.6"),
            List.of(new MonthlyReportData.CategoryRow(ActivityCategory.TRANSPORTATION, new BigDecimal("42.50"), new BigDecimal("100.0"))),
            List.of(new MonthlyReportData.TopActivityRow("METRO", "Metro rail", ActivityCategory.TRANSPORTATION, new BigDecimal("42.50"), new BigDecimal("100.0"))),
            List.of(),
            List.of(new MonthlyReportData.UsedFactorRow("METRO", "Metro rail", "passenger-km", new BigDecimal("0.030000"), "DEFRA", "2024"))
        );
        byte[] rendered = renderer.render(data);
        when(monthlyReportService.generateMonthlyPdf("2026-10")).thenReturn(rendered);

        MvcResult result = mockMvc.perform(get("/api/reports/monthly")
                .param("month", "2026-10")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken))
            .andExpect(status().isOk())
            .andExpect(header().string(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_PDF_VALUE))
            .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"vayu-report-2026-10.pdf\""))
            .andReturn();

        byte[] body = result.getResponse().getContentAsByteArray();
        assertTrue(body.length > 100);
        assertEquals("%PDF", new String(body, 0, 4));
    }
}
