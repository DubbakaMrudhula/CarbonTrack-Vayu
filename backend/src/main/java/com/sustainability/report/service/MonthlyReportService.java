package com.sustainability.report.service;

import com.sustainability.activity.entity.ActivityLog;
import com.sustainability.activity.repository.ActivityLogRepository;
import com.sustainability.analytics.repository.AnalyticsRepository;
import com.sustainability.config.AppProperties;
import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.emission.entity.EmissionFactor;
import com.sustainability.exception.ResourceNotFoundException;
import com.sustainability.goal.entity.Goal;
import com.sustainability.goal.repository.GoalRepository;
import com.sustainability.report.dto.MonthlyReportData;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@Transactional(readOnly = true)
public class MonthlyReportService {

    private final UserRepository userRepository;
    private final ActivityLogRepository activityLogRepository;
    private final AnalyticsRepository analyticsRepository;
    private final GoalRepository goalRepository;
    private final AppProperties appProperties;
    private final PdfReportRenderer pdfReportRenderer;
    private final UserCsvReportExporter csvReportExporter;

    public MonthlyReportService(
        UserRepository userRepository,
        ActivityLogRepository activityLogRepository,
        AnalyticsRepository analyticsRepository,
        GoalRepository goalRepository,
        AppProperties appProperties,
        PdfReportRenderer pdfReportRenderer
    ) {
        this(
            userRepository,
            activityLogRepository,
            analyticsRepository,
            goalRepository,
            appProperties,
            pdfReportRenderer,
            null
        );
    }

    @Autowired
    public MonthlyReportService(
        UserRepository userRepository,
        ActivityLogRepository activityLogRepository,
        AnalyticsRepository analyticsRepository,
        GoalRepository goalRepository,
        AppProperties appProperties,
        PdfReportRenderer pdfReportRenderer,
        ObjectProvider<UserCsvReportExporter> csvExporterProvider
    ) {
        this.userRepository = userRepository;
        this.activityLogRepository = activityLogRepository;
        this.analyticsRepository = analyticsRepository;
        this.goalRepository = goalRepository;
        this.appProperties = appProperties;
        this.pdfReportRenderer = pdfReportRenderer;
        UserCsvReportExporter resolved = csvExporterProvider != null ? csvExporterProvider.getIfAvailable() : null;
        this.csvReportExporter = resolved != null ? resolved : new UserCsvReportExporter();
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

    public byte[] generateMonthlyPdf(String monthParam) {
        User user = getAuthenticatedUser();
        ZoneId zone = ZoneId.of(appProperties.getTimezone() != null ? appProperties.getTimezone() : "Asia/Kolkata");
        YearMonth month = parseAndValidateMonth(monthParam, user, zone);

        MonthlyReportData data = buildReportData(user, month, LocalDate.now(zone));
        return pdfReportRenderer.render(data);
    }

    public byte[] generateMonthlyCsv(String monthParam) {
        User user = getAuthenticatedUser();
        ZoneId zone = ZoneId.of(appProperties.getTimezone() != null ? appProperties.getTimezone() : "Asia/Kolkata");
        YearMonth month = parseAndValidateMonth(monthParam, user, zone);
        LocalDate from = month.atDay(1);
        LocalDate to = month.atEndOfMonth();
        List<ActivityLog> logs = activityLogRepository.findByUserIdAndLogDateBetweenOrderByLogDateAscIdAsc(
            user.getId(), from, to
        );
        return csvReportExporter.exportRangeCsv(user, from, to, logs);
    }

    public YearMonth parseAndValidateMonth(String monthParam, User user, ZoneId zone) {
        if (monthParam == null || monthParam.isBlank()) {
            throw new IllegalArgumentException("Month parameter (YYYY-MM) is required.");
        }
        YearMonth requested;
        try {
            requested = YearMonth.parse(monthParam.trim());
        } catch (DateTimeParseException ex) {
            throw new IllegalArgumentException("Month must be in YYYY-MM format.");
        }

        YearMonth currentMonth = YearMonth.now(zone);
        YearMonth minByWindow = currentMonth.minusMonths(23);
        YearMonth regMonth = user.getCreatedAt() != null
            ? YearMonth.from(user.getCreatedAt().atZone(zone))
            : minByWindow;
        YearMonth earliestAllowed = regMonth.isAfter(minByWindow) ? regMonth : minByWindow;

        if (requested.isAfter(currentMonth)) {
            throw new IllegalArgumentException("Month cannot be in the future.");
        }
        if (requested.isBefore(earliestAllowed)) {
            throw new IllegalArgumentException("Month is outside the allowed reporting range.");
        }
        return requested;
    }

    public MonthlyReportData buildReportData(User user, YearMonth month, LocalDate generatedDate) {
        LocalDate from = month.atDay(1);
        LocalDate to = month.atEndOfMonth();

        List<ActivityLog> logs = activityLogRepository
            .findByUserIdAndLogDateBetweenOrderByLogDateAscIdAsc(user.getId(), from, to);

        Map<ActivityCategory, BigDecimal> catTotals = new EnumMap<>(ActivityCategory.class);
        for (ActivityCategory cat : ActivityCategory.values()) {
            catTotals.put(cat, BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP));
        }

        BigDecimal totalKg = BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP);
        Map<String, BigDecimal> byTypeTotal = new LinkedHashMap<>();
        Map<String, ActivityCategory> byTypeCat = new LinkedHashMap<>();
        Map<String, String> byTypeName = new LinkedHashMap<>();
        Map<String, MonthlyReportData.UsedFactorRow> usedFactorMap = new LinkedHashMap<>();

        for (ActivityLog log : logs) {
            BigDecimal em = log.getEmissionKgCo2e() != null ? log.getEmissionKgCo2e() : BigDecimal.ZERO;
            totalKg = totalKg.add(em);
            catTotals.put(log.getCategory(), catTotals.get(log.getCategory()).add(em));

            String type = log.getActivityType();
            EmissionFactor f = log.getEmissionFactor();
            String disp = (f != null && f.getDisplayName() != null) ? f.getDisplayName() : type;
            byTypeTotal.merge(type, em, BigDecimal::add);
            byTypeCat.putIfAbsent(type, log.getCategory());
            byTypeName.putIfAbsent(type, disp);

            String factorKey = type + "|" + log.getUnit() + "|" + log.getFactorUsed().stripTrailingZeros().toPlainString();
            usedFactorMap.putIfAbsent(factorKey, new MonthlyReportData.UsedFactorRow(
                type,
                disp,
                log.getUnit(),
                log.getFactorUsed(),
                f != null ? f.getSourceName() : "Recorded snapshot",
                f != null ? f.getSourceYear() : ""
            ));
        }

        BigDecimal dailyAvg = totalKg.divide(BigDecimal.valueOf(month.lengthOfMonth()), 4, RoundingMode.HALF_UP);

        // Previous month total for comparison
        YearMonth prevMonth = month.minusMonths(1);
        List<Object[]> prevRows = analyticsRepository.findCategoryTotals(user.getId(), prevMonth.atDay(1), prevMonth.atEndOfMonth());
        BigDecimal prevTotal = BigDecimal.ZERO;
        for (Object[] r : prevRows) {
            BigDecimal val = (BigDecimal) r[1];
            if (val != null) prevTotal = prevTotal.add(val);
        }
        BigDecimal prevChangePct = null;
        if (prevTotal.compareTo(BigDecimal.ZERO) > 0) {
            prevChangePct = totalKg.subtract(prevTotal)
                .multiply(new BigDecimal("100"))
                .divide(prevTotal, 1, RoundingMode.HALF_UP);
        }

        List<MonthlyReportData.CategoryRow> categoryRows = new ArrayList<>();
        for (ActivityCategory cat : ActivityCategory.values()) {
            BigDecimal ct = catTotals.get(cat);
            BigDecimal share = totalKg.compareTo(BigDecimal.ZERO) > 0
                ? ct.multiply(new BigDecimal("100")).divide(totalKg, 1, RoundingMode.HALF_UP)
                : BigDecimal.ZERO.setScale(1, RoundingMode.HALF_UP);
            categoryRows.add(new MonthlyReportData.CategoryRow(cat, ct.setScale(2, RoundingMode.HALF_UP), share));
        }

        final BigDecimal monthTotal = totalKg;
        List<MonthlyReportData.TopActivityRow> topActivities = byTypeTotal.entrySet().stream()
            .sorted(Map.Entry.<String, BigDecimal>comparingByValue().reversed())
            .limit(5)
            .map(e -> {
                BigDecimal share = monthTotal.compareTo(BigDecimal.ZERO) > 0
                    ? e.getValue().multiply(new BigDecimal("100")).divide(monthTotal, 1, RoundingMode.HALF_UP)
                    : BigDecimal.ZERO.setScale(1, RoundingMode.HALF_UP);
                return new MonthlyReportData.TopActivityRow(
                    e.getKey(),
                    byTypeName.get(e.getKey()),
                    byTypeCat.get(e.getKey()),
                    e.getValue().setScale(2, RoundingMode.HALF_UP),
                    share
                );
            })
            .toList();

        List<Goal> userGoals = goalRepository.findByUserIdOrderByCreatedAtDesc(user.getId());
        List<MonthlyReportData.GoalResultRow> goalsEnded = userGoals.stream()
            .filter(g -> g.getEndDate() != null && !g.getEndDate().isBefore(from) && !g.getEndDate().isAfter(to))
            .map(g -> new MonthlyReportData.GoalResultRow(
                g.getTitle(),
                g.getTargetReductionPct(),
                g.getFinalTotalKg(),
                g.getTargetEmissionKgCo2e(),
                g.getStatus() != null ? g.getStatus().name() : "UNKNOWN"
            ))
            .toList();

        List<MonthlyReportData.UsedFactorRow> usedFactors = usedFactorMap.values().stream()
            .sorted(Comparator.comparing(MonthlyReportData.UsedFactorRow::displayName))
            .toList();

        return new MonthlyReportData(
            user.getName(),
            month,
            generatedDate,
            totalKg.setScale(2, RoundingMode.HALF_UP),
            logs.size(),
            dailyAvg.setScale(2, RoundingMode.HALF_UP),
            prevTotal.setScale(2, RoundingMode.HALF_UP),
            prevChangePct,
            categoryRows,
            topActivities,
            goalsEnded,
            usedFactors
        );
    }
}
