package com.sustainability.report.service;

import com.sustainability.activity.entity.ActivityLog;
import com.sustainability.activity.repository.ActivityLogRepository;
import com.sustainability.common.AppEmailSender;
import com.sustainability.common.AppEmailSender.EmailDeliveryStatus;
import com.sustainability.common.RateLimiter;
import com.sustainability.config.AppProperties;
import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.exception.ResourceNotFoundException;
import com.sustainability.exception.TooManyRequestsException;
import com.sustainability.report.dto.DigestDtos.EmailDigestPreferencesResponse;
import com.sustainability.report.dto.DigestDtos.SendEmailDigestResponse;
import com.sustainability.report.dto.DigestDtos.UpdateEmailDigestPreferencesRequest;
import com.sustainability.user.entity.Role;
import com.sustainability.user.entity.User;
import com.sustainability.user.entity.UserPreference;
import com.sustainability.user.repository.UserPreferenceRepository;
import com.sustainability.user.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.util.HtmlUtils;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.EnumMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Service
public class UserEmailDigestService {

    private static final Logger log = LoggerFactory.getLogger(UserEmailDigestService.class);
    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private final UserRepository userRepository;
    private final UserPreferenceRepository preferenceRepository;
    private final ActivityLogRepository activityLogRepository;
    private final UserCsvReportExporter csvReportExporter;
    private final AppEmailSender appEmailSender;
    private final AppProperties appProperties;
    private final MonthlyReportService monthlyReportService;
    private final RateLimiter rateLimiter;

    public UserEmailDigestService(
        UserRepository userRepository,
        UserPreferenceRepository preferenceRepository,
        ActivityLogRepository activityLogRepository,
        UserCsvReportExporter csvReportExporter,
        AppEmailSender appEmailSender,
        AppProperties appProperties,
        MonthlyReportService monthlyReportService,
        RateLimiter rateLimiter
    ) {
        this.userRepository = userRepository;
        this.preferenceRepository = preferenceRepository;
        this.activityLogRepository = activityLogRepository;
        this.csvReportExporter = csvReportExporter;
        this.appEmailSender = appEmailSender;
        this.appProperties = appProperties;
        this.monthlyReportService = monthlyReportService;
        this.rateLimiter = rateLimiter;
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

    private ZoneId appZone() {
        return ZoneId.of(StringUtils.hasText(appProperties.getTimezone()) ? appProperties.getTimezone() : "Asia/Kolkata");
    }

    private UserPreference getOrCreatePreference(User user) {
        return preferenceRepository.findByUserId(user.getId())
            .orElseGet(() -> preferenceRepository.save(
                UserPreference.builder()
                    .user(user)
                    .country("India")
                    .currency("INR")
                    .dietType("VEGETARIAN")
                    .primaryTransport("METRO")
                    .householdSize(1)
                    .focusCategories("TRANSPORTATION,ELECTRICITY")
                    .emailReportsEnabled(true)
                    .build()
            ));
    }

    @Transactional
    public EmailDigestPreferencesResponse getPreferences() {
        User user = getAuthenticatedUser();
        UserPreference pref = getOrCreatePreference(user);
        return toPrefsResponse(pref);
    }

    @Transactional
    public EmailDigestPreferencesResponse updatePreferences(UpdateEmailDigestPreferencesRequest request) {
        User user = getAuthenticatedUser();
        UserPreference pref = getOrCreatePreference(user);
        pref.setEmailReportsEnabled(Boolean.TRUE.equals(request.emailReportsEnabled()));
        UserPreference saved = preferenceRepository.save(pref);
        return toPrefsResponse(saved);
    }

    @Transactional
    public SendEmailDigestResponse sendManualDigest(String periodParam, String monthParam) {
        User user = getAuthenticatedUser();
        if (!rateLimiter.allowRequest("user-email-digest:" + user.getId(), 10, Duration.ofHours(1))) {
            throw new TooManyRequestsException("Too many digest emails requested this hour. Please wait and try again.");
        }

        ZoneId zone = appZone();
        LocalDate today = LocalDate.now(zone);
        String period = StringUtils.hasText(periodParam)
            ? periodParam.trim().toUpperCase(Locale.ROOT)
            : "WEEKLY";

        if ("MONTHLY".equals(period)) {
            YearMonth month = StringUtils.hasText(monthParam)
                ? monthlyReportService.parseAndValidateMonth(monthParam, user, zone)
                : YearMonth.now(zone);
            return sendMonthlyCsvDigest(user, getOrCreatePreference(user), month, false);
        }
        if ("WEEKLY".equals(period)) {
            return sendWeeklyDigest(user, getOrCreatePreference(user), today.minusDays(6), today, today);
        }
        throw new IllegalArgumentException("Period must be WEEKLY or MONTHLY");
    }

    @Transactional
    public int runScheduledDigests() {
        ZoneId zone = appZone();
        LocalDate today = LocalDate.now(zone);
        YearMonth prevMonth = YearMonth.from(today).minusMonths(1);
        List<User> activeUsers = userRepository.findAllByRoleAndEnabledTrue(Role.USER);

        int sentCount = 0;
        for (User user : activeUsers) {
            try {
                UserPreference pref = getOrCreatePreference(user);
                if (!pref.isEmailReportsEnabled()) {
                    continue;
                }

                LocalDate createdDate = user.getCreatedAt() != null
                    ? user.getCreatedAt().atZone(zone).toLocalDate()
                    : today;

                boolean weeklyDue = pref.getLastWeeklyDigestDate() == null
                    ? !today.isBefore(createdDate.plusDays(7))
                    : !today.isBefore(pref.getLastWeeklyDigestDate().plusDays(7));

                if (weeklyDue) {
                    SendEmailDigestResponse res = sendWeeklyDigest(
                        user, pref, today.minusDays(7), today.minusDays(1), today
                    );
                    if (res.sent()) sentCount++;
                }

                YearMonth createdMonth = YearMonth.from(createdDate);
                boolean monthlyDue = !createdMonth.isAfter(prevMonth)
                    && !prevMonth.toString().equals(pref.getLastMonthlyDigestMonth());

                if (monthlyDue) {
                    SendEmailDigestResponse res = sendMonthlyCsvDigest(user, pref, prevMonth, true);
                    if (res.sent()) sentCount++;
                }
            } catch (Exception ex) {
                log.warn("Failed scheduled email digest for user {}: {}", user.getEmail(), ex.getMessage());
            }
        }
        return sentCount;
    }

    private SendEmailDigestResponse sendWeeklyDigest(
        User user,
        UserPreference pref,
        LocalDate from,
        LocalDate to,
        LocalDate recordDate
    ) {
        List<ActivityLog> logs = activityLogRepository.findByUserIdAndLogDateBetweenOrderByLogDateAscIdAsc(
            user.getId(), from, to
        );
        byte[] csvBytes = csvReportExporter.exportRangeCsv(user, from, to, logs);
        String filename = "vayu-7day-" + to + ".csv";

        BigDecimal totalKg = sumEmissions(logs);
        Map<ActivityCategory, BigDecimal> byCat = groupByCategory(logs);
        String subject = "Your 7-Day Vayu Carbon Digest (" + from.format(DATE_FMT) + " to " + to.format(DATE_FMT) + ")";
        String plain = buildDigestPlain(user.getName(), "7-Day Carbon Summary", from, to, logs.size(), totalKg, byCat, filename);
        String html = buildDigestHtml(
            "7-DAY CARBON DIGEST",
            "Your 7-Day Carbon Summary",
            from.format(DATE_FMT) + " to " + to.format(DATE_FMT),
            "linear-gradient(135deg,#0D3B2E 0%,#156247 55%,#10B981 100%)",
            "#156247",
            user.getName(),
            from,
            to,
            logs.size(),
            totalKg,
            byCat,
            filename
        );

        EmailDeliveryStatus status = appEmailSender.sendEmailWithAttachment(
            user.getEmail(), subject, plain, html, filename, csvBytes, "text/csv"
        );
        if (status == EmailDeliveryStatus.SENT) {
            pref.setLastWeeklyDigestDate(recordDate);
            preferenceRepository.save(pref);
        }
        return toSendResponse("WEEKLY", user.getEmail(), from, to, logs.size(), totalKg, filename, status);
    }

    private SendEmailDigestResponse sendMonthlyCsvDigest(
        User user,
        UserPreference pref,
        YearMonth month,
        boolean markCompletedMonth
    ) {
        LocalDate from = month.atDay(1);
        LocalDate to = month.atEndOfMonth();
        List<ActivityLog> logs = activityLogRepository.findByUserIdAndLogDateBetweenOrderByLogDateAscIdAsc(
            user.getId(), from, to
        );
        byte[] csvBytes = csvReportExporter.exportRangeCsv(user, from, to, logs);
        String filename = "vayu-monthly-data-" + month + ".csv";

        BigDecimal totalKg = sumEmissions(logs);
        Map<ActivityCategory, BigDecimal> byCat = groupByCategory(logs);
        String subject = "Your Vayu Monthly Carbon Data Sheet (" + month + ")";
        String plain = buildDigestPlain(user.getName(), "Monthly Carbon CSV Report", from, to, logs.size(), totalKg, byCat, filename);
        String html = buildDigestHtml(
            "MONTHLY DATA SHEET",
            "Monthly Carbon Summary (" + month + ")",
            "Full CSV activity sheet attached for " + from.format(DATE_FMT) + " to " + to.format(DATE_FMT),
            "linear-gradient(135deg,#064E3B 0%,#0F766E 60%,#14B8A6 100%)",
            "#0F766E",
            user.getName(),
            from,
            to,
            logs.size(),
            totalKg,
            byCat,
            filename
        );

        EmailDeliveryStatus status = appEmailSender.sendEmailWithAttachment(
            user.getEmail(), subject, plain, html, filename, csvBytes, "text/csv"
        );
        if (status == EmailDeliveryStatus.SENT && markCompletedMonth) {
            pref.setLastMonthlyDigestMonth(month.toString());
            preferenceRepository.save(pref);
        }
        return toSendResponse("MONTHLY", user.getEmail(), from, to, logs.size(), totalKg, filename, status);
    }

    private BigDecimal sumEmissions(List<ActivityLog> logs) {
        BigDecimal total = BigDecimal.ZERO;
        for (ActivityLog l : logs) {
            if (l.getEmissionKgCo2e() != null) total = total.add(l.getEmissionKgCo2e());
        }
        return total.setScale(2, RoundingMode.HALF_UP);
    }

    private Map<ActivityCategory, BigDecimal> groupByCategory(List<ActivityLog> logs) {
        Map<ActivityCategory, BigDecimal> map = new EnumMap<>(ActivityCategory.class);
        for (ActivityCategory cat : ActivityCategory.values()) {
            map.put(cat, BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
        }
        for (ActivityLog l : logs) {
            if (l.getCategory() != null && l.getEmissionKgCo2e() != null) {
                map.put(l.getCategory(), map.get(l.getCategory()).add(l.getEmissionKgCo2e()).setScale(2, RoundingMode.HALF_UP));
            }
        }
        return map;
    }

    private String buildDigestPlain(
        String name,
        String heading,
        LocalDate from,
        LocalDate to,
        int count,
        BigDecimal totalKg,
        Map<ActivityCategory, BigDecimal> byCat,
        String filename
    ) {
        StringBuilder sb = new StringBuilder();
        sb.append("Hello ").append(name).append(",\n\n");
        sb.append(heading).append(" (").append(from.format(DATE_FMT)).append(" to ").append(to.format(DATE_FMT)).append(")\n");
        sb.append("Activities logged: ").append(count).append('\n');
        sb.append("Total emissions: ").append(totalKg.toPlainString()).append(" kg CO2e\n\n");
        for (ActivityCategory cat : ActivityCategory.values()) {
            sb.append(cat.name()).append(": ").append(byCat.get(cat).toPlainString()).append(" kg CO2e\n");
        }
        sb.append("\nAttached CSV data sheet: ").append(filename).append('\n');
        return sb.toString();
    }

    private String buildDigestHtml(
        String eyebrow,
        String title,
        String subtitle,
        String gradient,
        String fallbackBg,
        String userName,
        LocalDate from,
        LocalDate to,
        int count,
        BigDecimal totalKg,
        Map<ActivityCategory, BigDecimal> byCat,
        String filename
    ) {
        String escName = HtmlUtils.htmlEscape(userName != null ? userName : "there");
        String escFile = HtmlUtils.htmlEscape(filename);
        String analyticsUrl = HtmlUtils.htmlEscape(appEmailSender.resolveFrontendBaseUrl() + "/analytics");

        StringBuilder rowsHtml = new StringBuilder();
        for (ActivityCategory cat : ActivityCategory.values()) {
            BigDecimal val = byCat.get(cat);
            rowsHtml.append("<tr>")
                .append("<td style=\"padding:9px 14px;border-bottom:1px solid #E2EEE6;font-size:13.5px;color:#1F2937;\">")
                .append(HtmlUtils.htmlEscape(formatCategoryLabel(cat)))
                .append("</td>")
                .append("<td style=\"padding:9px 14px;border-bottom:1px solid #E2EEE6;text-align:right;font-weight:700;font-size:13.5px;color:#065F46;\">")
                .append(val.toPlainString())
                .append(" kg</td>")
                .append("</tr>");
        }

        String bodyHtml = """
            <p style="margin:0 0 14px;">Hello <strong style="color:#0D3B2E;">%s</strong>,</p>
            <p style="margin:0 0 18px;">
              Here is your Vayu carbon summary for <strong>%s to %s</strong>. Your detailed data sheet (<strong>%s</strong>) is attached and can be opened directly in Excel or Google Sheets.
            </p>
            <table role="presentation" width="100%%" cellspacing="0" cellpadding="0" style="margin:0 0 18px;">
              <tr>
                <td width="50%%" style="padding:14px 16px;background-color:#ECFDF5;border:1px solid #A7F3D0;border-radius:10px;">
                  <div style="font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#047857;">Total Emissions</div>
                  <div style="font-size:22px;font-weight:800;color:#064E3B;margin-top:4px;">%s kg CO2e</div>
                </td>
                <td width="12"></td>
                <td width="50%%" style="padding:14px 16px;background-color:#FFFBEB;border:1px solid #FDE68A;border-radius:10px;">
                  <div style="font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#B45309;">Activities Logged</div>
                  <div style="font-size:22px;font-weight:800;color:#78350F;margin-top:4px;">%d entries</div>
                </td>
              </tr>
            </table>
            <table role="presentation" width="100%%" cellspacing="0" cellpadding="0" style="margin:0 0 20px;border:1px solid #D1E7DD;border-radius:10px;overflow:hidden;border-collapse:separate;">
              <tr>
                <th align="left" style="padding:10px 14px;background-color:#F2FBF6;font-size:12px;font-weight:700;color:#065F46;border-bottom:1px solid #D1E7DD;">Category</th>
                <th align="right" style="padding:10px 14px;background-color:#F2FBF6;font-size:12px;font-weight:700;color:#065F46;border-bottom:1px solid #D1E7DD;">Footprint</th>
              </tr>
              %s
            </table>
            <p style="margin:0;text-align:center;">
              <a href="%s" style="display:inline-block;padding:11px 24px;background-color:#15803D;background:linear-gradient(135deg,#15803D 0%%,#059669 100%%);color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:700;border-radius:8px;">
                View Full Analytics
              </a>
            </p>
            """.formatted(
            escName,
            from.format(DATE_FMT),
            to.format(DATE_FMT),
            escFile,
            totalKg.toPlainString(),
            count,
            rowsHtml.toString(),
            analyticsUrl
        );

        return AppEmailSender.renderBrandedEmail(
            eyebrow,
            title,
            subtitle,
            gradient,
            fallbackBg,
            bodyHtml,
            "You can manage automatic 7-day and monthly email reports anytime under Settings."
        );
    }

    private String formatCategoryLabel(ActivityCategory cat) {
        return switch (cat) {
            case TRANSPORTATION -> "Transportation";
            case ELECTRICITY -> "Electricity";
            case FOOD -> "Food";
            case SHOPPING -> "Shopping";
        };
    }

    private EmailDigestPreferencesResponse toPrefsResponse(UserPreference pref) {
        return new EmailDigestPreferencesResponse(
            pref.isEmailReportsEnabled(),
            pref.getLastWeeklyDigestDate(),
            pref.getLastMonthlyDigestMonth()
        );
    }

    private SendEmailDigestResponse toSendResponse(
        String period,
        String email,
        LocalDate from,
        LocalDate to,
        int count,
        BigDecimal totalKg,
        String filename,
        EmailDeliveryStatus status
    ) {
        String detail = switch (status) {
            case SENT -> "Email with " + filename + " sent to " + email + ".";
            case NOT_CONFIGURED -> "SMTP email delivery is not configured on the server. Download the CSV directly instead.";
            case FAILED -> "Email delivery failed right now. Please try again or download the CSV directly.";
        };
        return new SendEmailDigestResponse(
            status == EmailDeliveryStatus.SENT,
            status.name(),
            period,
            email,
            from,
            to,
            count,
            totalKg,
            filename,
            detail
        );
    }
}
