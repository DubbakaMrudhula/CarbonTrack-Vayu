package com.sustainability.community.service;

import com.sustainability.analytics.repository.AnalyticsRepository;
import com.sustainability.challenge.entity.ChallengeTemplate;
import com.sustainability.challenge.entity.UserChallenge;
import com.sustainability.challenge.repository.ChallengeTemplateRepository;
import com.sustainability.challenge.repository.UserChallengeRepository;
import com.sustainability.community.dto.CommunityChallengeResponse;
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
import java.time.temporal.IsoFields;
import java.time.temporal.TemporalAdjusters;
import java.util.List;
import java.util.Optional;

@Service
public class CommunityChallengeService {

    private final ChallengeTemplateRepository templateRepository;
    private final UserChallengeRepository userChallengeRepository;
    private final AnalyticsRepository analyticsRepository;
    private final UserRepository userRepository;
    private final AppProperties appProperties;

    public CommunityChallengeService(
        ChallengeTemplateRepository templateRepository,
        UserChallengeRepository userChallengeRepository,
        AnalyticsRepository analyticsRepository,
        UserRepository userRepository,
        AppProperties appProperties
    ) {
        this.templateRepository = templateRepository;
        this.userChallengeRepository = userChallengeRepository;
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

    @Transactional
    public CommunityChallengeResponse getWeeklyChallenge(LocalDate date) {
        User user = getAuthenticatedUser();
        ZoneId zone = ZoneId.of(appProperties.getTimezone());
        LocalDate effectiveDate = date != null ? date : LocalDate.now(zone);
        LocalDate weekStart = effectiveDate.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        LocalDate weekEnd = weekStart.plusDays(6);

        List<ChallengeTemplate> templates = templateRepository.findByActiveTrueOrderBySortOrderAscIdAsc();
        if (templates.isEmpty()) {
            return new CommunityChallengeResponse(null, null, null, null, null, 0, weekStart, "NOT_JOINED", null, null);
        }

        int isoWeek = effectiveDate.get(IsoFields.WEEK_OF_WEEK_BASED_YEAR);
        int index = Math.floorMod(isoWeek - 1, templates.size());
        ChallengeTemplate featured = templates.get(index);

        Optional<UserChallenge> myUcOpt = userChallengeRepository
            .findByUserIdAndTemplateIdAndWeekStart(user.getId(), featured.getId(), weekStart);

        String myStatus = "NOT_JOINED";
        if (myUcOpt.isPresent()) {
            UserChallenge myUc = myUcOpt.get();
            myStatus = evaluateStatus(myUc, featured, weekStart, weekEnd, effectiveDate);
        }

        List<UserChallenge> participants = userChallengeRepository.findByTemplateIdAndWeekStart(featured.getId(), weekStart);
        int minCohort = appProperties.getCommunity().getMinCohort();
        Integer participantCount = null;
        Integer completedCount = null;

        if (participants.size() >= minCohort) {
            participantCount = participants.size();
            int completed = 0;
            for (UserChallenge p : participants) {
                String st = evaluateStatus(p, featured, weekStart, weekEnd, effectiveDate);
                if ("COMPLETED".equals(st)) {
                    completed++;
                }
            }
            completedCount = completed;
        }

        return new CommunityChallengeResponse(
            featured.getId(),
            featured.getCode(),
            featured.getTitle(),
            featured.getDescription(),
            featured.getCategory(),
            featured.getTargetDays(),
            weekStart,
            myStatus,
            participantCount,
            completedCount
        );
    }

    private String evaluateStatus(
        UserChallenge uc,
        ChallengeTemplate template,
        LocalDate weekStart,
        LocalDate weekEnd,
        LocalDate effectiveDate
    ) {
        if ("COMPLETED".equals(uc.getStatus())) {
            return "COMPLETED";
        }
        long loggedDays = analyticsRepository.countDistinctLoggedDaysForCategory(
            uc.getUser().getId(),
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
            userChallengeRepository.save(uc);
            return "COMPLETED";
        }
        if (effectiveDate.isAfter(weekEnd)) {
            if (!"NOT_COMPLETED".equals(uc.getStatus())) {
                uc.setStatus("NOT_COMPLETED");
                userChallengeRepository.save(uc);
            }
            return "NOT_COMPLETED";
        }
        return "ACTIVE";
    }
}
