package com.sustainability.analytics.service;

import com.sustainability.analytics.dto.ActivityNoteResponse;
import com.sustainability.analytics.repository.AnalyticsRepository;
import com.sustainability.config.AppProperties;
import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.exception.ResourceNotFoundException;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;

@Service
@Transactional(readOnly = true)
public class UnusualActivityService {

    private final AnalyticsRepository analyticsRepository;
    private final UserRepository userRepository;
    private final AppProperties appProperties;
    private final UnusualActivityCalculator calculator = new UnusualActivityCalculator();

    public UnusualActivityService(
        AnalyticsRepository analyticsRepository,
        UserRepository userRepository,
        AppProperties appProperties
    ) {
        this.analyticsRepository = analyticsRepository;
        this.userRepository = userRepository;
        this.appProperties = appProperties;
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

    public ActivityNoteResponse getNotes(LocalDate date) {
        User user = getAuthenticatedUser();
        ZoneId zone = ZoneId.of(appProperties.getTimezone() != null ? appProperties.getTimezone() : "Asia/Kolkata");
        LocalDate refDate = (date != null) ? date : LocalDate.now(zone);

        List<LocalDate> allDates = analyticsRepository.findAllHistoricalLogDates(user.getId());
        LocalDate earliest = allDates.isEmpty() ? null : allDates.get(0);

        Map<ActivityCategory, BigDecimal> currentTotals = fetchWindowTotals(user.getId(), refDate.minusDays(6), refDate);
        Map<ActivityCategory, List<BigDecimal>> priorWindows = new EnumMap<>(ActivityCategory.class);
        for (ActivityCategory cat : ActivityCategory.values()) {
            priorWindows.put(cat, new ArrayList<>(4));
        }

        for (int w = 1; w <= 4; w++) {
            LocalDate wEnd = refDate.minusDays(7L * w);
            LocalDate wStart = wEnd.minusDays(6);
            Map<ActivityCategory, BigDecimal> wTotals = fetchWindowTotals(user.getId(), wStart, wEnd);
            for (ActivityCategory cat : ActivityCategory.values()) {
                priorWindows.get(cat).add(wTotals.getOrDefault(cat, BigDecimal.ZERO));
            }
        }

        return calculator.calculate(
            refDate,
            earliest,
            currentTotals,
            priorWindows,
            BigDecimal.valueOf(appProperties.getNotes().getMinAverageKg()),
            BigDecimal.valueOf(appProperties.getNotes().getHighRatio()),
            BigDecimal.valueOf(appProperties.getNotes().getLowRatio())
        );
    }

    private Map<ActivityCategory, BigDecimal> fetchWindowTotals(Long userId, LocalDate from, LocalDate to) {
        Map<ActivityCategory, BigDecimal> map = new EnumMap<>(ActivityCategory.class);
        for (ActivityCategory cat : ActivityCategory.values()) {
            map.put(cat, BigDecimal.ZERO);
        }
        List<Object[]> rows = analyticsRepository.findCategoryTotals(userId, from, to);
        for (Object[] r : rows) {
            ActivityCategory cat = (ActivityCategory) r[0];
            BigDecimal val = (BigDecimal) r[1];
            if (cat != null && val != null) {
                map.put(cat, val);
            }
        }
        return map;
    }
}
