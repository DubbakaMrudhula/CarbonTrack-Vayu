package com.sustainability.challenge.service;

import com.sustainability.activity.entity.ActivityLog;
import com.sustainability.activity.repository.ActivityLogRepository;
import com.sustainability.analytics.listener.AnalyticsCacheEvictionListener;
import com.sustainability.badge.service.BadgeService;
import com.sustainability.challenge.dto.ChallengeDtos.ActiveChallengeDto;
import com.sustainability.challenge.dto.ChallengeDtos.AvailableChallengeDto;
import com.sustainability.challenge.dto.ChallengeDtos.ChallengeHistoryDto;
import com.sustainability.challenge.entity.ChallengeTemplate;
import com.sustainability.challenge.entity.UserChallenge;
import com.sustainability.challenge.repository.ChallengeTemplateRepository;
import com.sustainability.challenge.repository.UserChallengeRepository;
import com.sustainability.challenge.service.ChallengeEvaluator.ActivityEntry;
import com.sustainability.challenge.service.ChallengeEvaluator.EvaluationResult;
import com.sustainability.challenge.service.ChallengeEvaluator.RuleSpec;
import com.sustainability.config.AppProperties;
import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.exception.ConflictException;
import com.sustainability.exception.ResourceNotFoundException;
import com.sustainability.notification.entity.NotificationType;
import com.sustainability.notification.service.NotificationService;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class ChallengeService {

    private static final Set<String> HISTORY_STATUSES = Set.of("COMPLETED", "FAILED", "NOT_COMPLETED");

    private final ChallengeTemplateRepository templateRepository;
    private final UserChallengeRepository userChallengeRepository;
    private final UserRepository userRepository;
    private final ActivityLogRepository activityLogRepository;
    private final NotificationService notificationService;
    private final ObjectProvider<BadgeService> badgeServiceProvider;
    private final AppProperties appProperties;
    private final AnalyticsCacheEvictionListener cacheEvictionListener;
    private final ChallengeEvaluator evaluator = new ChallengeEvaluator();

    public ChallengeService(
        ChallengeTemplateRepository templateRepository,
        UserChallengeRepository userChallengeRepository,
        UserRepository userRepository,
        ActivityLogRepository activityLogRepository,
        NotificationService notificationService,
        ObjectProvider<BadgeService> badgeServiceProvider,
        AppProperties appProperties,
        AnalyticsCacheEvictionListener cacheEvictionListener
    ) {
        this.templateRepository = templateRepository;
        this.userChallengeRepository = userChallengeRepository;
        this.userRepository = userRepository;
        this.activityLogRepository = activityLogRepository;
        this.notificationService = notificationService;
        this.badgeServiceProvider = badgeServiceProvider;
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

    private LocalDate resolveWeekStart(LocalDate date) {
        ZoneId zone = ZoneId.of(appProperties.getTimezone());
        LocalDate effectiveDate = date != null ? date : LocalDate.now(zone);
        return effectiveDate.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
    }

    private LocalDate todayInZone() {
        return LocalDate.now(ZoneId.of(appProperties.getTimezone()));
    }

    @Transactional
    public List<AvailableChallengeDto> getAvailableChallenges(LocalDate date) {
        User user = getAuthenticatedUser();
        LocalDate today = date != null ? date : todayInZone();
        LocalDate currentWeekStart = resolveWeekStart(today);
        finalizeEndedChallengesForUser(user.getId(), today);

        List<ChallengeTemplate> templates = templateRepository.findByActiveTrueOrderBySortOrderAscIdAsc();
        List<UserChallenge> joinedList = userChallengeRepository
            .findByUserIdAndWeekStartOrderByJoinedAtAscIdAsc(user.getId(), currentWeekStart);

        Set<Long> joinedTemplateIds = joinedList.stream()
            .map(uc -> uc.getTemplate().getId())
            .collect(Collectors.toSet());
        long activeCount = joinedList.stream().filter(uc -> "ACTIVE".equals(uc.getStatus())).count();
        int maxPerWeek = Math.max(1, appProperties.getChallenges().getMaxPerWeek());

        List<AvailableChallengeDto> result = new ArrayList<>(templates.size());
        for (ChallengeTemplate t : templates) {
            boolean alreadyJoined = joinedTemplateIds.contains(t.getId());
            String reason = null;
            BigDecimal refAvg = null;

            if ("WEEK_TOTAL_BELOW_OWN_AVERAGE".equals(t.getRuleType())) {
                List<BigDecimal> priorTotals = fetchPriorWeekTotals(user.getId(), currentWeekStart, t.getCategory());
                Optional<BigDecimal> avgOpt = evaluator.computeEligibleBaselineAverage(
                    priorTotals,
                    appProperties.getChallenges().getAvgMinWeeksWithData(),
                    appProperties.getChallenges().getAvgMinKg()
                );
                if (avgOpt.isPresent()) {
                    refAvg = avgOpt.get();
                } else {
                    reason = "NEEDS_HISTORY";
                }
            }

            if (alreadyJoined) {
                reason = "ALREADY_JOINED";
            } else if (reason == null && activeCount >= maxPerWeek) {
                reason = "MAX_ACTIVE_REACHED";
            }

            result.add(new AvailableChallengeDto(
                t.getId(),
                t.getCode(),
                t.getCategory(),
                t.getRuleType(),
                t.effectiveTarget(),
                t.getRuleParams(),
                reason == null,
                reason,
                alreadyJoined,
                refAvg
            ));
        }
        return result;
    }

    @Transactional
    public List<ActiveChallengeDto> getCurrentChallenges(LocalDate date) {
        User user = getAuthenticatedUser();
        LocalDate today = date != null ? date : todayInZone();
        LocalDate weekStart = resolveWeekStart(today);
        finalizeEndedChallengesForUser(user.getId(), today);

        evaluateUserChallengesForWeek(user.getId(), weekStart);

        List<UserChallenge> list = userChallengeRepository
            .findByUserIdAndWeekStartOrderByJoinedAtAscIdAsc(user.getId(), weekStart);

        Instant now = Instant.now();
        return list.stream().map(uc -> {
            ChallengeTemplate t = uc.getTemplate();
            boolean active = "ACTIVE".equals(uc.getStatus());
            int prog = uc.getProgress() != null ? uc.getProgress() : 0;
            boolean within24h = uc.getJoinedAt() != null && ChronoUnit.HOURS.between(uc.getJoinedAt(), now) < 24;
            boolean canLeave = active && (within24h || prog == 0);
            return new ActiveChallengeDto(
                uc.getId(),
                t.getId(),
                t.getCode(),
                t.getCategory(),
                t.getRuleType(),
                t.getRuleParams(),
                prog,
                t.effectiveTarget(),
                uc.getStatus(),
                uc.getWeekStart(),
                uc.getWeekStart().plusDays(6),
                uc.getJoinedAt(),
                uc.getCompletedAt(),
                canLeave
            );
        }).toList();
    }

    @Transactional
    public Page<ChallengeHistoryDto> getChallengeHistory(Pageable pageable) {
        User user = getAuthenticatedUser();
        finalizeEndedChallengesForUser(user.getId(), todayInZone());
        return userChallengeRepository
            .findByUserIdAndStatusInOrderByWeekStartDescIdDesc(user.getId(), HISTORY_STATUSES, pageable)
            .map(uc -> new ChallengeHistoryDto(
                uc.getId(),
                uc.getTemplate().getId(),
                uc.getTemplate().getCode(),
                uc.getTemplate().getCategory(),
                uc.getTemplate().getRuleType(),
                uc.getProgress() != null ? uc.getProgress() : 0,
                uc.getTemplate().effectiveTarget(),
                uc.getStatus(),
                uc.getWeekStart(),
                uc.getWeekStart().plusDays(6),
                uc.getCompletedAt()
            ));
    }

    @Transactional
    public Map<String, Object> joinWeeklyChallenge(Long templateId, LocalDate date) {
        User user = getAuthenticatedUser();
        ChallengeTemplate template = templateRepository.findById(templateId)
            .filter(t -> Boolean.TRUE.equals(t.getActive()))
            .orElseThrow(() -> new ResourceNotFoundException("Challenge template not found"));

        LocalDate today = date != null ? date : todayInZone();
        LocalDate weekStart = resolveWeekStart(today);
        finalizeEndedChallengesForUser(user.getId(), today);

        Optional<UserChallenge> existingOpt = userChallengeRepository
            .findByUserIdAndTemplateIdAndWeekStart(user.getId(), template.getId(), weekStart);

        if (existingOpt.isEmpty()) {
            long activeCount = userChallengeRepository
                .countByUserIdAndWeekStartAndStatus(user.getId(), weekStart, "ACTIVE");
            int maxPerWeek = Math.max(1, appProperties.getChallenges().getMaxPerWeek());
            if (activeCount >= maxPerWeek) {
                throw new ConflictException("You can have at most " + maxPerWeek + " active challenges per week.");
            }
            if ("WEEK_TOTAL_BELOW_OWN_AVERAGE".equals(template.getRuleType())) {
                List<BigDecimal> prior = fetchPriorWeekTotals(user.getId(), weekStart, template.getCategory());
                if (evaluator.computeEligibleBaselineAverage(
                    prior,
                    appProperties.getChallenges().getAvgMinWeeksWithData(),
                    appProperties.getChallenges().getAvgMinKg()
                ).isEmpty()) {
                    throw new IllegalArgumentException("At least 3 of the previous 4 weeks with entries (minimum 1 kg average) are required to join this challenge.");
                }
            }
        }

        UserChallenge uc = existingOpt.orElseGet(() -> UserChallenge.builder()
            .user(user)
            .template(template)
            .weekStart(weekStart)
            .status("ACTIVE")
            .progress(0)
            .joinedAt(Instant.now())
            .createdAt(Instant.now())
            .build());

        UserChallenge saved = userChallengeRepository.save(uc);
        evaluateSingleChallenge(saved, weekStart, today.isAfter(weekStart.plusDays(6)));
        cacheEvictionListener.evictCommunityAndLeaderboardCaches();

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("id", saved.getId());
        response.put("templateId", template.getId());
        response.put("code", template.getCode());
        response.put("weekStart", weekStart.toString());
        response.put("status", saved.getStatus());
        response.put("progress", saved.getProgress());
        response.put("target", template.effectiveTarget());
        return response;
    }

    @Transactional
    public void leaveChallenge(Long id) {
        User user = getAuthenticatedUser();
        UserChallenge uc = userChallengeRepository.findByIdAndUserId(id, user.getId())
            .orElseThrow(() -> new ResourceNotFoundException("Challenge not found with id: " + id));
        if (!"ACTIVE".equals(uc.getStatus())) {
            throw new ConflictException("Only active challenges can be left.");
        }
        int prog = uc.getProgress() != null ? uc.getProgress() : 0;
        boolean within24h = uc.getJoinedAt() != null && ChronoUnit.HOURS.between(uc.getJoinedAt(), Instant.now()) < 24;
        if (!within24h && prog > 0) {
            throw new ConflictException("Challenges with progress can only be left within 24 hours of joining.");
        }
        userChallengeRepository.delete(uc);
        cacheEvictionListener.evictCommunityAndLeaderboardCaches();
    }

    @Transactional
    public void evaluateUserChallengesForWeek(Long userId, LocalDate anyDateInWeek) {
        if (userId == null || anyDateInWeek == null) return;
        LocalDate weekStart = anyDateInWeek.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        List<UserChallenge> list = userChallengeRepository
            .findByUserIdAndWeekStartOrderByJoinedAtAscIdAsc(userId, weekStart);
        boolean weekEnded = weekStart.plusDays(6).isBefore(todayInZone());
        for (UserChallenge uc : list) {
            if ("ACTIVE".equals(uc.getStatus())) {
                evaluateSingleChallenge(uc, weekStart, weekEnded);
            }
        }
    }

    @Transactional
    public int finalizeEndedChallenges(LocalDate today) {
        LocalDate cutoffWeekStart = today.minusDays(6);
        List<UserChallenge> expired = userChallengeRepository.findByStatusAndWeekStartBefore("ACTIVE", cutoffWeekStart);
        return finalizeList(expired);
    }

    @Transactional
    public int finalizeEndedChallengesForUser(Long userId, LocalDate today) {
        LocalDate cutoffWeekStart = today.minusDays(6);
        List<UserChallenge> expired = userChallengeRepository
            .findByUserIdAndStatusAndWeekStartBefore(userId, "ACTIVE", cutoffWeekStart);
        return finalizeList(expired);
    }

    private int finalizeList(List<UserChallenge> expired) {
        int finalized = 0;
        for (UserChallenge uc : expired) {
            if (uc.getWeekStart() != null) {
                evaluateSingleChallenge(uc, uc.getWeekStart(), true);
                if (!"COMPLETED".equals(uc.getStatus())) {
                    uc.setStatus("FAILED");
                    userChallengeRepository.save(uc);
                }
                finalized++;
            }
        }
        return finalized;
    }

    private void evaluateSingleChallenge(UserChallenge uc, LocalDate weekStart, boolean finalizing) {
        ChallengeTemplate t = uc.getTemplate();
        LocalDate weekEnd = weekStart.plusDays(6);
        List<ActivityEntry> entries = activityLogRepository
            .findByUserIdAndLogDateBetweenOrderByLogDateAscIdAsc(uc.getUser().getId(), weekStart, weekEnd)
            .stream()
            .map(ActivityEntry::from)
            .toList();

        List<BigDecimal> priorTotals = "WEEK_TOTAL_BELOW_OWN_AVERAGE".equals(t.getRuleType())
            ? fetchPriorWeekTotals(uc.getUser().getId(), weekStart, t.getCategory())
            : List.of();

        EvaluationResult res = evaluator.evaluate(
            RuleSpec.from(t),
            entries,
            priorTotals,
            appProperties.getChallenges().getAvgMinWeeksWithData(),
            appProperties.getChallenges().getAvgMinKg(),
            finalizing
        );

        uc.setProgress(res.progress());
        if (res.completed()) {
            uc.setStatus("COMPLETED");
            if (uc.getCompletedAt() == null) {
                uc.setCompletedAt(Instant.now());
            }
            userChallengeRepository.save(uc);
            notifyCompletion(uc);
        } else {
            if (finalizing) {
                uc.setStatus("FAILED");
            }
            userChallengeRepository.save(uc);
        }
    }

    private void notifyCompletion(UserChallenge uc) {
        User user = uc.getUser();
        ChallengeTemplate t = uc.getTemplate();
        String dedupeKey = "challenge-completed-" + uc.getId();
        notificationService.createNotification(
            user,
            NotificationType.CHALLENGE_COMPLETED,
            "Weekly challenge completed: " + t.getCode(),
            "You reached the target of " + t.effectiveTarget() + " for week starting " + uc.getWeekStart() + ".",
            null,
            dedupeKey
        );
        BadgeService bs = badgeServiceProvider != null ? badgeServiceProvider.getIfAvailable() : null;
        if (bs != null) {
            bs.evaluateBadgesForUser(user);
        }
    }

    private List<BigDecimal> fetchPriorWeekTotals(Long userId, LocalDate currentWeekStart, ActivityCategory category) {
        int lookback = Math.max(4, appProperties.getChallenges().getAvgLookbackWeeks());
        LocalDate earliestStart = currentWeekStart.minusWeeks(lookback);
        LocalDate latestEnd = currentWeekStart.minusDays(1);
        List<ActivityLog> logs = activityLogRepository
            .findByUserIdAndLogDateBetweenOrderByLogDateAscIdAsc(userId, earliestStart, latestEnd);

        List<BigDecimal> weeklyTotals = new ArrayList<>(lookback);
        for (int i = lookback; i >= 1; i--) {
            LocalDate ws = currentWeekStart.minusWeeks(i);
            LocalDate we = ws.plusDays(6);
            BigDecimal sum = BigDecimal.ZERO;
            for (ActivityLog l : logs) {
                if ((l.getLogDate().isEqual(ws) || l.getLogDate().isAfter(ws))
                    && (l.getLogDate().isEqual(we) || l.getLogDate().isBefore(we))
                    && (category == null || l.getCategory() == category)
                    && l.getEmissionKgCo2e() != null) {
                    sum = sum.add(l.getEmissionKgCo2e());
                }
            }
            weeklyTotals.add(sum);
        }
        return weeklyTotals;
    }
}
