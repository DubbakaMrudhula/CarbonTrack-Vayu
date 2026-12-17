package com.sustainability.wrapped.service;

import com.sustainability.config.AppProperties;
import com.sustainability.exception.ResourceNotFoundException;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import com.sustainability.wrapped.dto.WrappedResponse;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;

@Service
public class WrappedService {

    private final UserRepository userRepository;
    private final WrappedCacheService wrappedCacheService;
    private final AppProperties appProperties;

    public WrappedService(
        UserRepository userRepository,
        WrappedCacheService wrappedCacheService,
        AppProperties appProperties
    ) {
        this.userRepository = userRepository;
        this.wrappedCacheService = wrappedCacheService;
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

    public WrappedResponse getWrapped(String periodRaw, String valueRaw) {
        User user = getAuthenticatedUser();
        ZoneId zone = ZoneId.of(appProperties.getTimezone());
        LocalDate today = LocalDate.now(zone);
        LocalDate regDate = user.getCreatedAt() != null
            ? user.getCreatedAt().atZone(zone).toLocalDate()
            : today;
        int maxMonthsBack = Math.max(1, appProperties.getWrapped().getMaxMonthsBack());

        String period = (periodRaw == null || periodRaw.isBlank()) ? "MONTH" : periodRaw.trim().toUpperCase();
        if ("MONTH".equals(period)) {
            YearMonth ym = parseMonth(valueRaw, today);
            YearMonth currentMonth = YearMonth.from(today);
            YearMonth regMonth = YearMonth.from(regDate);
            if (ym.isAfter(currentMonth)) {
                throw new IllegalArgumentException("Wrapped period cannot be in the future.");
            }
            if (ym.isBefore(regMonth)) {
                throw new IllegalArgumentException("Wrapped period cannot be before registration month.");
            }
            if (ChronoUnit.MONTHS.between(ym, currentMonth) > maxMonthsBack) {
                throw new IllegalArgumentException("Wrapped period cannot be more than " + maxMonthsBack + " months back.");
            }
            YearMonth prevYm = ym.minusMonths(1);
            return wrappedCacheService.computeWrapped(
                user.getId(), "MONTH", ym.toString(),
                ym.atDay(1), ym.atEndOfMonth(),
                prevYm.atDay(1), prevYm.atEndOfMonth()
            );
        } else if ("YEAR".equals(period)) {
            int year = parseYear(valueRaw, today);
            if (year > today.getYear()) {
                throw new IllegalArgumentException("Wrapped year cannot be in the future.");
            }
            if (year < regDate.getYear()) {
                throw new IllegalArgumentException("Wrapped year cannot be before registration year.");
            }
            if ((today.getYear() - year) * 12 > maxMonthsBack) {
                throw new IllegalArgumentException("Wrapped year cannot be more than " + maxMonthsBack + " months back.");
            }
            LocalDate start = LocalDate.of(year, 1, 1);
            LocalDate end = LocalDate.of(year, 12, 31);
            LocalDate prevStart = LocalDate.of(year - 1, 1, 1);
            LocalDate prevEnd = LocalDate.of(year - 1, 12, 31);
            return wrappedCacheService.computeWrapped(
                user.getId(), "YEAR", String.valueOf(year),
                start, end, prevStart, prevEnd
            );
        } else {
            throw new IllegalArgumentException("Period must be MONTH or YEAR.");
        }
    }

    private YearMonth parseMonth(String raw, LocalDate today) {
        if (raw == null || raw.isBlank()) {
            return YearMonth.from(today);
        }
        try {
            return YearMonth.parse(raw.trim());
        } catch (Exception ex) {
            throw new IllegalArgumentException("Month value must use YYYY-MM format.");
        }
    }

    private int parseYear(String raw, LocalDate today) {
        if (raw == null || raw.isBlank()) {
            return today.getYear();
        }
        try {
            return Integer.parseInt(raw.trim());
        } catch (NumberFormatException ex) {
            throw new IllegalArgumentException("Year value must be YYYY.");
        }
    }
}
