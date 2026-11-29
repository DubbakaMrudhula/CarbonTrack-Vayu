package com.sustainability.challenge.service;

import com.sustainability.analytics.listener.AnalyticsCacheEvictionListener;
import com.sustainability.analytics.repository.AnalyticsRepository;
import com.sustainability.challenge.entity.ChallengeTemplate;
import com.sustainability.challenge.entity.UserChallenge;
import com.sustainability.challenge.repository.ChallengeTemplateRepository;
import com.sustainability.challenge.repository.UserChallengeRepository;
import com.sustainability.config.AppProperties;
import com.sustainability.exception.ResourceNotFoundException;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.TemporalAdjusters;
import java.util.Map;

@Service
public class ChallengeService {

    private final ChallengeTemplateRepository templateRepository;
    private final UserChallengeRepository userChallengeRepository;
    private final UserRepository userRepository;
    private final AnalyticsRepository analyticsRepository;
    private final AppProperties appProperties;
    private final AnalyticsCacheEvictionListener cacheEvictionListener;

    public ChallengeService(
        ChallengeTemplateRepository templateRepository,
        UserChallengeRepository userChallengeRepository,
        UserRepository userRepository,
        AnalyticsRepository analyticsRepository,
        AppProperties appProperties,
        AnalyticsCacheEvictionListener cacheEvictionListener
    ) {
        this.templateRepository = templateRepository;
        this.userChallengeRepository = userChallengeRepository;
        this.userRepository = userRepository;
        this.analyticsRepository = analyticsRepository;
        this.appProperties = appProperties;
        this.cacheEvictionListener = cacheEvictionListener;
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

    @Transactional
    public Map<String, Object> joinWeeklyChallenge(Long templateId, LocalDate date) {
        User user = getAuthenticatedUser();
        ChallengeTemplate template = templateRepository.findById(templateId)
            .filter(t -> Boolean.TRUE.equals(t.getActive()))
            .orElseThrow(() -> new ResourceNotFoundException("Challenge template not found"));

        ZoneId zone = ZoneId.of(appProperties.getTimezone());
        LocalDate effectiveDate = date != null ? date : LocalDate.now(zone);
        LocalDate weekStart = effectiveDate.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        LocalDate weekEnd = weekStart.plusDays(6);

        UserChallenge uc = userChallengeRepository
            .findByUserIdAndTemplateIdAndWeekStart(user.getId(), template.getId(), weekStart)
            .orElseGet(() -> UserChallenge.builder()
                .user(user)
                .template(template)
                .weekStart(weekStart)
                .status("ACTIVE")
                .build());

        long loggedDays = analyticsRepository.countDistinctLoggedDaysForCategory(
            user.getId(),
            template.getCategory() != null,
            template.getCategory(),
            weekStart,
            weekEnd
        );

        if (loggedDays >= template.getTargetDays()) {
            uc.setStatus("COMPLETED");
            if (uc.getCompletedAt() == null) {
                uc.setCompletedAt(Instant.now());
            }
        }

        UserChallenge saved = userChallengeRepository.save(uc);
        cacheEvictionListener.evictCommunityAndLeaderboardCaches();

        return Map.of(
            "templateId", template.getId(),
            "code", template.getCode(),
            "weekStart", weekStart.toString(),
            "status", saved.getStatus()
        );
    }
}
