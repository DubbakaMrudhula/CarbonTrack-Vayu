package com.sustainability.report;

import com.sustainability.activity.entity.ActivityLog;
import com.sustainability.activity.entity.ActivitySource;
import com.sustainability.activity.repository.ActivityLogRepository;
import com.sustainability.analytics.repository.AnalyticsRepository;
import com.sustainability.auth.security.AuthEntryPoint;
import com.sustainability.auth.security.CustomAccessDeniedHandler;
import com.sustainability.auth.security.CustomUserDetails;
import com.sustainability.auth.security.CustomUserDetailsService;
import com.sustainability.auth.security.JwtAuthenticationFilter;
import com.sustainability.auth.security.JwtService;
import com.sustainability.auth.service.PasswordResetEmailSender;
import com.sustainability.badge.entity.Badge;
import com.sustainability.badge.entity.UserBadge;
import com.sustainability.badge.repository.BadgeRepository;
import com.sustainability.badge.repository.UserBadgeRepository;
import com.sustainability.badge.service.BadgeService;
import com.sustainability.common.AppEmailSender;
import com.sustainability.common.AppEmailSender.EmailDeliveryStatus;
import com.sustainability.common.RateLimiter;
import com.sustainability.config.AppProperties;
import com.sustainability.config.CorsConfig;
import com.sustainability.config.SecurityConfig;
import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.emission.entity.EmissionFactor;
import com.sustainability.exception.GlobalExceptionHandler;
import com.sustainability.exception.TooManyRequestsException;
import com.sustainability.goal.entity.Goal;
import com.sustainability.goal.entity.GoalStatus;
import com.sustainability.goal.repository.GoalRepository;
import com.sustainability.goal.service.GoalService;
import com.sustainability.notification.service.NotificationService;
import com.sustainability.report.controller.EmailDigestController;
import com.sustainability.report.controller.ReportController;
import com.sustainability.report.dto.DigestDtos.EmailDigestPreferencesResponse;
import com.sustainability.report.dto.DigestDtos.SendEmailDigestResponse;
import com.sustainability.report.service.MonthlyReportService;
import com.sustainability.report.service.UserCsvReportExporter;
import com.sustainability.report.service.UserEmailDigestService;
import com.sustainability.user.entity.Role;
import com.sustainability.user.entity.User;
import com.sustainability.user.entity.UserPreference;
import com.sustainability.user.repository.UserPreferenceRepository;
import com.sustainability.user.repository.UserRepository;
import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.containsString;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class EmailDigestAndCsvTest {

    @Nested
    class ServiceAndCsvTests {
        private UserRepository userRepository;
        private UserPreferenceRepository preferenceRepository;
        private ActivityLogRepository activityLogRepository;
        private AppEmailSender appEmailSender;
        private MonthlyReportService monthlyReportService;
        private RateLimiter rateLimiter;
        private AppProperties appProperties;
        private UserCsvReportExporter csvExporter;
        private UserEmailDigestService digestService;

        @BeforeEach
        void init() {
            userRepository = mock(UserRepository.class);
            preferenceRepository = mock(UserPreferenceRepository.class);
            activityLogRepository = mock(ActivityLogRepository.class);
            appEmailSender = mock(AppEmailSender.class);
            monthlyReportService = mock(MonthlyReportService.class);
            rateLimiter = mock(RateLimiter.class);
            appProperties = new AppProperties();
            appProperties.setTimezone("Asia/Kolkata");
            csvExporter = new UserCsvReportExporter();
            digestService = new UserEmailDigestService(
                userRepository, preferenceRepository, activityLogRepository,
                csvExporter, appEmailSender, appProperties, monthlyReportService, rateLimiter
            );
            when(appEmailSender.resolveFrontendBaseUrl()).thenReturn("http://localhost:5173");
        }

        @AfterEach
        void cleanAuth() {
            SecurityContextHolder.clearContext();
        }

        @Test
        void csvExporterWritesUtf8BomNeutralizesFormulasAndSumsCategories() {
            User u = User.builder().id(1L).name("Asha").email("asha@vayu.test").build();
            EmissionFactor car = EmissionFactor.builder().activityType("CAR_PETROL").displayName("Petrol car").build();
            ActivityLog row = ActivityLog.builder()
                .user(u)
                .category(ActivityCategory.TRANSPORTATION)
                .activityType("CAR_PETROL")
                .emissionFactor(car)
                .quantity(new BigDecimal("10.0000"))
                .unit("km")
                .factorUsed(new BigDecimal("0.170000"))
                .emissionKgCo2e(new BigDecimal("1.7000"))
                .logDate(LocalDate.of(2026, 12, 1))
                .source(ActivitySource.MANUAL)
                .notes("=CMD('calc')")
                .build();

            byte[] bytes = csvExporter.exportRangeCsv(u, LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 31), List.of(row));
            assertThat(bytes[0]).isEqualTo((byte) 0xEF);
            assertThat(bytes[1]).isEqualTo((byte) 0xBB);
            assertThat(bytes[2]).isEqualTo((byte) 0xBF);

            String text = new String(bytes, 3, bytes.length - 3, StandardCharsets.UTF_8);
            assertThat(text)
                .contains("01/12/2026")
                .contains("Petrol car")
                .contains("\"'=CMD('calc')\"")
                .contains("Total Emissions (kg CO2e),1.7000")
                .contains("Category TRANSPORTATION (kg CO2e),1.7000");
        }

        @Test
        void appEmailSenderAttachesCsvToMimeMessage() {
            PasswordResetEmailSender smtpHelper = mock(PasswordResetEmailSender.class);
            JavaMailSenderImpl mailSender = mock(JavaMailSenderImpl.class);
            appProperties.getPasswordReset().setSmtpHost("smtp.gmail.com");
            appProperties.getPasswordReset().setSmtpPort(587);
            when(smtpHelper.isSmtpConfigured(any())).thenReturn(true);
            when(smtpHelper.buildMailSender(any())).thenReturn(mailSender);
            when(smtpHelper.resolveFromAddress(any())).thenReturn("no-reply@vayu.local");
            when(mailSender.createMimeMessage()).thenReturn(
                new MimeMessage((Session) null),
                new MimeMessage((Session) null)
            );

            AppEmailSender realSender = new AppEmailSender(appProperties, smtpHelper);
            EmailDeliveryStatus status = realSender.sendEmailWithAttachment(
                "user@vayu.test",
                "Weekly CSV",
                "See attached",
                "<p>See attached</p>",
                "report.csv",
                "a,b\n1,2\n".getBytes(StandardCharsets.UTF_8),
                "text/csv"
            );

            assertThat(status).isEqualTo(EmailDeliveryStatus.SENT);
            verify(mailSender).send(any(MimeMessage.class));
        }

        @Test
        void scheduledDigestSendsAfter7DaysAndForPreviousCompletedMonth() {
            ZoneId zone = ZoneId.of("Asia/Kolkata");
            LocalDate today = LocalDate.now(zone);
            YearMonth prevMonth = YearMonth.from(today).minusMonths(1);
            Instant fortyDaysAgo = today.minusDays(40).atStartOfDay(zone).toInstant();

            User dueUser = User.builder()
                .id(10L).name("Due User").email("due@vayu.test")
                .role(Role.USER).enabled(true).createdAt(fortyDaysAgo).build();
            UserPreference duePref = UserPreference.builder()
                .id(1L).user(dueUser).emailReportsEnabled(true)
                .lastWeeklyDigestDate(today.minusDays(7))
                .lastMonthlyDigestMonth(null)
                .build();

            User recentUser = User.builder()
                .id(11L).name("Recent User").email("recent@vayu.test")
                .role(Role.USER).enabled(true).createdAt(fortyDaysAgo).build();
            UserPreference recentPref = UserPreference.builder()
                .id(2L).user(recentUser).emailReportsEnabled(true)
                .lastWeeklyDigestDate(today.minusDays(3))
                .lastMonthlyDigestMonth(prevMonth.toString())
                .build();

            when(userRepository.findAllByRoleAndEnabledTrue(Role.USER)).thenReturn(List.of(dueUser, recentUser));
            when(preferenceRepository.findByUserId(10L)).thenReturn(Optional.of(duePref));
            when(preferenceRepository.findByUserId(11L)).thenReturn(Optional.of(recentPref));
            when(activityLogRepository.findByUserIdAndLogDateBetweenOrderByLogDateAscIdAsc(any(), any(), any()))
                .thenReturn(List.of());
            when(appEmailSender.sendEmailWithAttachment(anyString(), anyString(), anyString(), anyString(), anyString(), any(), anyString()))
                .thenReturn(EmailDeliveryStatus.SENT);

            int sent = digestService.runScheduledDigests();

            assertThat(sent).isEqualTo(2);
            assertThat(duePref.getLastWeeklyDigestDate()).isEqualTo(today);
            assertThat(duePref.getLastMonthlyDigestMonth()).isEqualTo(prevMonth.toString());
            verify(appEmailSender, never()).sendEmailWithAttachment(
                eq("recent@vayu.test"), anyString(), anyString(), anyString(), anyString(), any(), anyString()
            );
        }

        @Test
        void manualDigestHonorsRateLimitAndUpdatesPreferences() {
            User user = User.builder().id(5L).name("Asha").email("asha@vayu.test").role(Role.USER).enabled(true).build();
            UserPreference pref = UserPreference.builder().id(9L).user(user).emailReportsEnabled(true).build();

            SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken("asha@vayu.test", "n/a", List.of())
            );
            when(userRepository.findByEmail("asha@vayu.test")).thenReturn(Optional.of(user));
            when(preferenceRepository.findByUserId(5L)).thenReturn(Optional.of(pref));
            when(rateLimiter.allowRequest(eq("user-email-digest:5"), eq(10), any(Duration.class))).thenReturn(true);
            when(activityLogRepository.findByUserIdAndLogDateBetweenOrderByLogDateAscIdAsc(any(), any(), any()))
                .thenReturn(List.of());
            when(appEmailSender.sendEmailWithAttachment(eq("asha@vayu.test"), anyString(), anyString(), anyString(), anyString(), any(), eq("text/csv")))
                .thenReturn(EmailDeliveryStatus.SENT);

            SendEmailDigestResponse res = digestService.sendManualDigest("WEEKLY", null);
            assertThat(res.sent()).isTrue();
            assertThat(res.attachmentFilename()).startsWith("vayu-7day-").endsWith(".csv");

            when(rateLimiter.allowRequest(eq("user-email-digest:5"), eq(10), any(Duration.class))).thenReturn(false);
            assertThatThrownBy(() -> digestService.sendManualDigest("WEEKLY", null))
                .isInstanceOf(TooManyRequestsException.class);
        }

        private static <T> ObjectProvider<T> providerOf(T instance) {
            return new ObjectProvider<>() {
                @Override public T getObject(Object... args) { return instance; }
                @Override public T getIfAvailable() { return instance; }
                @Override public T getIfUnique() { return instance; }
                @Override public T getObject() { return instance; }
            };
        }

        @Test
        void goalAchievedAndBadgeEarnedTriggerCongratulationsEmailsOnlyOnce() {
            AnalyticsRepository analyticsRepo = mock(AnalyticsRepository.class);
            GoalRepository goalRepo = mock(GoalRepository.class);
            BadgeRepository badgeRepo = mock(BadgeRepository.class);
            UserBadgeRepository userBadgeRepo = mock(UserBadgeRepository.class);
            NotificationService notifService = mock(NotificationService.class);

            User user = User.builder().id(8L).name("Asha").email("asha@vayu.test").role(Role.USER).enabled(true).build();
            Goal goal = Goal.builder()
                .id(31L)
                .user(user)
                .title("Cut Monthly Commute")
                .targetReductionPct(new BigDecimal("20"))
                .startDate(LocalDate.of(2026, 11, 1))
                .endDate(LocalDate.of(2026, 11, 30))
                .periodDays(30)
                .targetDailyKg(new BigDecimal("5.0000"))
                .targetEmissionKgCo2e(new BigDecimal("150.0000"))
                .status(GoalStatus.ACTIVE)
                .build();

            GoalService goalService = new GoalService(
                goalRepo, userRepository, analyticsRepo, notifService, null, providerOf(appEmailSender)
            );
            when(analyticsRepo.findCategoryTotals(8L, goal.getStartDate(), goal.getEndDate()))
                .thenReturn(List.<Object[]>of(new Object[]{ActivityCategory.TRANSPORTATION, new BigDecimal("110.0000")}));

            goalService.finalizeGoal(goal, LocalDate.of(2026, 12, 1));

            assertThat(goal.getStatus()).isEqualTo(GoalStatus.ACHIEVED);
            verify(appEmailSender).sendGoalAchievedCongratsEmail(
                eq(user), eq("Cut Monthly Commute"), eq(new BigDecimal("20")),
                eq(new BigDecimal("110.0000")), eq(new BigDecimal("150.0000")),
                eq(goal.getStartDate()), eq(goal.getEndDate())
            );

            Badge badge = Badge.builder().id(3L).code("FIRST_ACTIVITY").name("First Step").description("Logged first activity").build();
            BadgeService badgeService = new BadgeService(
                badgeRepo, userBadgeRepo, userRepository, goalRepo, analyticsRepo, notifService, null, providerOf(appEmailSender)
            );
            when(badgeRepo.findByCode("FIRST_ACTIVITY")).thenReturn(Optional.of(badge));
            when(userBadgeRepo.existsByUserIdAndBadgeId(8L, 3L)).thenReturn(false).thenReturn(true);

            assertThat(badgeService.awardBadgeIfEligible(user, "FIRST_ACTIVITY")).isTrue();
            assertThat(badgeService.awardBadgeIfEligible(user, "FIRST_ACTIVITY")).isFalse();
            verify(appEmailSender).sendBadgeEarnedCongratsEmail(eq(user), eq("First Step"), eq("Logged first activity"), eq("FIRST_ACTIVITY"));
            verify(userBadgeRepo).save(any(UserBadge.class));
        }

        @Test
        void milestoneCongratsHtmlMethodsSendCelebrationEmails() throws Exception {
            PasswordResetEmailSender smtpHelper = mock(PasswordResetEmailSender.class);
            JavaMailSenderImpl mailSender = mock(JavaMailSenderImpl.class);
            appProperties.getPasswordReset().setSmtpHost("smtp.gmail.com");
            appProperties.getPasswordReset().setSmtpPort(587);
            when(smtpHelper.isSmtpConfigured(any())).thenReturn(true);
            when(smtpHelper.buildMailSender(any())).thenReturn(mailSender);
            when(smtpHelper.resolveFromAddress(any())).thenReturn("no-reply@vayu.local");
            when(mailSender.createMimeMessage()).thenReturn(
                new MimeMessage((Session) null),
                new MimeMessage((Session) null)
            );

            AppEmailSender realSender = new AppEmailSender(appProperties, smtpHelper);
            User user = User.builder().id(8L).name("Asha").email("asha@vayu.test").build();

            EmailDeliveryStatus goalStatus = realSender.sendGoalAchievedCongratsEmail(
                user, "Low Carbon Month", new BigDecimal("15"), new BigDecimal("95.00"), new BigDecimal("120.00"),
                LocalDate.of(2026, 11, 1), LocalDate.of(2026, 11, 30)
            );
            EmailDeliveryStatus badgeStatus = realSender.sendBadgeEarnedCongratsEmail(
                user, "7-Day Streak", "Logged activities 7 days in a row.", "STREAK_7_DAYS"
            );

            assertThat(goalStatus).isEqualTo(EmailDeliveryStatus.SENT);
            assertThat(badgeStatus).isEqualTo(EmailDeliveryStatus.SENT);
            ArgumentCaptor<MimeMessage> msgCaptor = ArgumentCaptor.forClass(MimeMessage.class);
            verify(mailSender, org.mockito.Mockito.times(2)).send(msgCaptor.capture());
            assertThat(msgCaptor.getAllValues().get(0).getSubject()).contains("Congratulations").contains("Low Carbon Month");
            assertThat(msgCaptor.getAllValues().get(1).getSubject()).contains("Congratulations").contains("7-Day Streak");
        }
    }

    @Nested
    @WebMvcTest(controllers = {ReportController.class, EmailDigestController.class})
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
    class SecurityAndEndpointTests {

        @Autowired private MockMvc mockMvc;
        @Autowired private JwtService jwtService;

        @MockitoBean private CustomUserDetailsService customUserDetailsService;
        @MockitoBean private MonthlyReportService monthlyReportService;
        @MockitoBean private UserEmailDigestService digestService;

        private String userToken;
        private String adminToken;
        private String orgToken;

        @BeforeEach
        void setupTokens() {
            User u = User.builder().id(1L).name("User").email("u@vayu.test").passwordHash("x").role(Role.USER).enabled(true).build();
            User a = User.builder().id(2L).name("Admin").email("a@vayu.test").passwordHash("x").role(Role.ADMIN).enabled(true).build();
            User o = User.builder().id(3L).name("Org").email("o@vayu.test").passwordHash("x").role(Role.ORGANIZATION).enabled(true).build();
            when(customUserDetailsService.loadUserByUsername("u@vayu.test")).thenReturn(new CustomUserDetails(u));
            when(customUserDetailsService.loadUserByUsername("a@vayu.test")).thenReturn(new CustomUserDetails(a));
            when(customUserDetailsService.loadUserByUsername("o@vayu.test")).thenReturn(new CustomUserDetails(o));
            userToken = jwtService.generateToken("u@vayu.test", Role.USER);
            adminToken = jwtService.generateToken("a@vayu.test", Role.ADMIN);
            orgToken = jwtService.generateToken("o@vayu.test", Role.ORGANIZATION);
        }

        @Test
        void endpointsEnforceRoleAndReturnCsvAndDigestPayloads() throws Exception {
            mockMvc.perform(get("/api/reports/monthly/csv").param("month", "2026-12"))
                .andExpect(status().isUnauthorized());
            mockMvc.perform(get("/api/reports/email-preferences"))
                .andExpect(status().isUnauthorized());

            mockMvc.perform(get("/api/reports/monthly/csv").param("month", "2026-12")
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isForbidden());
            mockMvc.perform(post("/api/reports/email-digest/send")
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + orgToken))
                .andExpect(status().isForbidden());

            when(monthlyReportService.generateMonthlyCsv("2026-12"))
                .thenReturn("Date,Category\n01/12/2026,FOOD\n".getBytes(StandardCharsets.UTF_8));
            when(digestService.getPreferences())
                .thenReturn(new EmailDigestPreferencesResponse(true, LocalDate.of(2026, 12, 1), "2026-11"));
            when(digestService.updatePreferences(any()))
                .thenReturn(new EmailDigestPreferencesResponse(false, LocalDate.of(2026, 12, 1), "2026-11"));
            when(digestService.sendManualDigest("MONTHLY", "2026-12"))
                .thenReturn(new SendEmailDigestResponse(true, "SENT", "MONTHLY", "u@vayu.test",
                    LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 31), 4, new BigDecimal("18.50"),
                    "vayu-monthly-data-2026-12.csv", "Email with vayu-monthly-data-2026-12.csv sent to u@vayu.test."));

            String userHdr = "Bearer " + userToken;

            mockMvc.perform(get("/api/reports/monthly/csv").param("month", "2026-12")
                    .header(HttpHeaders.AUTHORIZATION, userHdr))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION, containsString("vayu-monthly-data-2026-12.csv")))
                .andExpect(content().string(containsString("01/12/2026,FOOD")));

            mockMvc.perform(get("/api/reports/email-preferences").header(HttpHeaders.AUTHORIZATION, userHdr))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("2026-11")));

            mockMvc.perform(put("/api/reports/email-preferences")
                    .header(HttpHeaders.AUTHORIZATION, userHdr)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("{\"emailReportsEnabled\":false}"))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("\"emailReportsEnabled\":false")));

            mockMvc.perform(post("/api/reports/email-digest/send")
                    .param("period", "MONTHLY")
                    .param("month", "2026-12")
                    .header(HttpHeaders.AUTHORIZATION, userHdr))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("vayu-monthly-data-2026-12.csv")));
        }
    }
}
