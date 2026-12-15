package com.sustainability.analytics.service;

import com.sustainability.analytics.dto.FlowDtos.FlowResponse;
import com.sustainability.config.AppProperties;
import com.sustainability.exception.ResourceNotFoundException;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;

@Service
public class FlowService {

    public static final int MAX_FLOW_DAYS = 366;

    private final UserRepository userRepository;
    private final FlowCacheService flowCacheService;
    private final AppProperties appProperties;

    public FlowService(
        UserRepository userRepository,
        FlowCacheService flowCacheService,
        AppProperties appProperties
    ) {
        this.userRepository = userRepository;
        this.flowCacheService = flowCacheService;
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

    public FlowResponse getFlow(LocalDate from, LocalDate to) {
        User user = getAuthenticatedUser();
        ZoneId zone = ZoneId.of(appProperties.getTimezone());
        LocalDate today = LocalDate.now(zone);

        LocalDate resolvedTo = (to != null) ? to : today;
        LocalDate resolvedFrom = (from != null) ? from : resolvedTo.minusDays(29);

        if (resolvedFrom.isAfter(resolvedTo)) {
            throw new IllegalArgumentException("From date cannot be after to date");
        }
        if (resolvedTo.isAfter(today)) {
            throw new IllegalArgumentException("To date cannot be in the future");
        }
        long days = ChronoUnit.DAYS.between(resolvedFrom, resolvedTo) + 1L;
        if (days > MAX_FLOW_DAYS) {
            throw new IllegalArgumentException("Date range cannot exceed " + MAX_FLOW_DAYS + " days");
        }

        return flowCacheService.computeFlow(user.getId(), resolvedFrom, resolvedTo);
    }
}
