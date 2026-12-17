package com.sustainability.goal.service;

import com.sustainability.analytics.repository.AnalyticsRepository;
import com.sustainability.baseline.entity.UserBaseline;
import com.sustainability.baseline.repository.UserBaselineRepository;
import com.sustainability.common.AppEmailSender;
import com.sustainability.exception.ResourceNotFoundException;
import com.sustainability.goal.dto.CreateGoalRequest;
import com.sustainability.goal.dto.GoalProgressResponse;
import com.sustainability.goal.dto.GoalResponse;
import com.sustainability.goal.entity.BaselineSource;
import com.sustainability.goal.entity.Goal;
import com.sustainability.goal.entity.GoalStatus;
import com.sustainability.goal.repository.GoalRepository;
import com.sustainability.notification.entity.NotificationType;
import com.sustainability.notification.service.NotificationService;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
public class GoalService {

    private static final Logger log = LoggerFactory.getLogger(GoalService.class);

    private final GoalRepository goalRepository;
    private final UserRepository userRepository;
    private final AnalyticsRepository analyticsRepository;
    private final NotificationService notificationService;
    private final UserBaselineRepository userBaselineRepository;
    private final AppEmailSender appEmailSender;
    private final GoalProgressCalculator calculator = new GoalProgressCalculator();

    @Value("${app.goals.at-risk-ratio:1.00}")
    private double atRiskRatio;

    @Value("${app.goals.off-track-ratio:1.10}")
    private double offTrackRatio;

    public GoalService(
        GoalRepository goalRepository,
        UserRepository userRepository,
        AnalyticsRepository analyticsRepository,
        NotificationService notificationService
    ) {
        this(goalRepository, userRepository, analyticsRepository, notificationService, null, null);
    }

    public GoalService(
        GoalRepository goalRepository,
        UserRepository userRepository,
        AnalyticsRepository analyticsRepository,
        NotificationService notificationService,
        ObjectProvider<UserBaselineRepository> userBaselineRepositoryProvider
    ) {
        this(goalRepository, userRepository, analyticsRepository, notificationService, userBaselineRepositoryProvider, null);
    }

    @Autowired
    public GoalService(
        GoalRepository goalRepository,
        UserRepository userRepository,
        AnalyticsRepository analyticsRepository,
        NotificationService notificationService,
        ObjectProvider<UserBaselineRepository> userBaselineRepositoryProvider,
        ObjectProvider<AppEmailSender> appEmailSenderProvider
    ) {
        this.goalRepository = goalRepository;
        this.userRepository = userRepository;
        this.analyticsRepository = analyticsRepository;
        this.notificationService = notificationService;
        this.userBaselineRepository = userBaselineRepositoryProvider != null
            ? userBaselineRepositoryProvider.getIfAvailable()
            : null;
        this.appEmailSender = appEmailSenderProvider != null
            ? appEmailSenderProvider.getIfAvailable()
            : null;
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
    public GoalResponse createGoal(CreateGoalRequest request) {
        User user = getAuthenticatedUser();

        LocalDate startDate = request.startDate() != null ? request.startDate() : LocalDate.now();
        LocalDate endDate = request.endDate();

        if (startDate.isBefore(LocalDate.now())) {
            throw new IllegalArgumentException("Start date cannot be in the past");
        }
        if (endDate.isBefore(startDate)) {
            throw new IllegalArgumentException("End date cannot be before start date");
        }

        long periodDays = ChronoUnit.DAYS.between(startDate, endDate) + 1;
        if (periodDays < 1 || periodDays > 90) {
            throw new IllegalArgumentException("Goal period must be between 1 and 90 days");
        }

        // Baseline: user's logged emissions over the past 30 days (including startDate)
        LocalDate baselineStart = startDate.minusDays(29);
        LocalDate baselineEnd = startDate;

        List<LocalDate> distinctDates = analyticsRepository.findDistinctLogDates(user.getId(), baselineStart, baselineEnd);
        BigDecimal baselineDaily = null;
        BaselineSource baselineSource = BaselineSource.HISTORY;

        if (distinctDates.size() < 7 && userBaselineRepository != null) {
            Optional<UserBaseline> quizOpt = userBaselineRepository.findByUserId(user.getId());
            if (quizOpt.isPresent() && quizOpt.get().getDailyKgEstimate() != null
                && quizOpt.get().getDailyKgEstimate().compareTo(BigDecimal.ZERO) > 0) {
                baselineDaily = quizOpt.get().getDailyKgEstimate().setScale(4, RoundingMode.HALF_UP);
                baselineSource = BaselineSource.QUIZ;
            }
        }

        if (baselineDaily == null) {
            if (distinctDates.isEmpty()) {
                throw new IllegalArgumentException("Log at least one activity in the last 30 days to establish your baseline before setting a goal.");
            }

            List<Object[]> rows = analyticsRepository.findCategoryTotals(user.getId(), baselineStart, baselineEnd);
            BigDecimal windowTotal = BigDecimal.ZERO;
            for (Object[] r : rows) {
                BigDecimal val = (BigDecimal) r[1];
                if (val != null) {
                    windowTotal = windowTotal.add(val);
                }
            }

            if (windowTotal.compareTo(BigDecimal.ZERO) <= 0) {
                throw new IllegalArgumentException("Your logged emissions in the last 30 days are zero. Log an activity with emissions before setting a reduction goal.");
            }

            // Use 30-day average when 7+ distinct days are logged; otherwise average across logged days
            int baselineDivisor = distinctDates.size() >= 7 ? 30 : distinctDates.size();
            baselineDaily = windowTotal.divide(BigDecimal.valueOf(baselineDivisor), 4, RoundingMode.HALF_UP);
        }

        BigDecimal pct = request.targetReductionPct();
        BigDecimal factor = BigDecimal.ONE.subtract(pct.divide(new BigDecimal("100"), 4, RoundingMode.HALF_UP));
        BigDecimal targetDaily = baselineDaily.multiply(factor).setScale(4, RoundingMode.HALF_UP);
        BigDecimal allowanceTotal = targetDaily.multiply(BigDecimal.valueOf(periodDays)).setScale(4, RoundingMode.HALF_UP);

        Goal goal = Goal.builder()
            .user(user)
            .title(request.title().trim())
            .targetReductionPct(pct)
            .startDate(startDate)
            .endDate(endDate)
            .periodDays((int) periodDays)
            .baselineDailyKg(baselineDaily)
            .baselineSource(baselineSource)
            .targetDailyKg(targetDaily)
            .targetEmissionKgCo2e(allowanceTotal)
            .status(GoalStatus.ACTIVE)
            .build();

        Goal saved = goalRepository.save(goal);
        log.info("Created goal {} for user {} (baselineDaily={}, targetDaily={})", saved.getId(), user.getId(), baselineDaily, targetDaily);
        return toResponse(saved);
    }

    @Transactional
    public Optional<Goal> findActiveGoalForUser(Long userId, LocalDate today) {
        List<Goal> activeList = goalRepository.findAllByUserIdAndStatusOrderByCreatedAtDesc(userId, GoalStatus.ACTIVE);
        if (activeList == null || activeList.isEmpty()) {
            Optional<Goal> singleOpt = goalRepository.findByUserIdAndStatus(userId, GoalStatus.ACTIVE);
            if (singleOpt.isEmpty()) {
                return Optional.empty();
            }
            activeList = List.of(singleOpt.get());
        }
        Optional<Goal> firstStillActive = Optional.empty();
        for (Goal goal : activeList) {
            if (goal.getEndDate().isBefore(today)) {
                finalizeGoal(goal, today);
            } else if (firstStillActive.isEmpty()) {
                firstStillActive = Optional.of(goal);
            }
        }
        return firstStillActive;
    }

    @Transactional
    public GoalProgressResponse getActiveGoal() {
        User user = getAuthenticatedUser();
        Optional<Goal> activeOpt = findActiveGoalForUser(user.getId(), LocalDate.now());
        return activeOpt.map(goal -> evaluateGoalProgress(goal, LocalDate.now())).orElse(null);
    }

    @Transactional(readOnly = true)
    public List<GoalResponse> getGoalHistory() {
        User user = getAuthenticatedUser();
        return goalRepository.findByUserIdOrderByCreatedAtDesc(user.getId()).stream()
            .map(this::toResponse)
            .toList();
    }

    @Transactional
    public GoalProgressResponse getGoalProgress(Long id) {
        User user = getAuthenticatedUser();
        Goal goal = goalRepository.findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Goal not found with id: " + id));

        if (!goal.getUser().getId().equals(user.getId())) {
            throw new ResourceNotFoundException("Goal not found with id: " + id);
        }

        if (goal.getStatus() == GoalStatus.ACTIVE && goal.getEndDate().isBefore(LocalDate.now())) {
            finalizeGoal(goal, LocalDate.now());
        }

        return evaluateGoalProgress(goal, LocalDate.now());
    }

    @Transactional
    public GoalResponse cancelGoal(Long id) {
        User user = getAuthenticatedUser();
        Goal goal = goalRepository.findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Goal not found with id: " + id));

        if (!goal.getUser().getId().equals(user.getId())) {
            throw new ResourceNotFoundException("Goal not found with id: " + id);
        }

        if (goal.getStatus() != GoalStatus.ACTIVE) {
            throw new IllegalArgumentException("Only active goals can be cancelled");
        }

        goal.setStatus(GoalStatus.CANCELLED);
        Goal saved = goalRepository.save(goal);
        log.info("Cancelled goal {} for user {}", saved.getId(), user.getId());
        return toResponse(saved);
    }

    @Transactional
    public void finalizeGoal(Goal goal, LocalDate today) {
        if (goal.getStatus() != GoalStatus.ACTIVE) {
            return;
        }

        LocalDate start = goal.getStartDate();
        LocalDate end = goal.getEndDate();

        List<Object[]> rows = analyticsRepository.findCategoryTotals(goal.getUser().getId(), start, end);
        BigDecimal actualTotal = BigDecimal.ZERO;
        for (Object[] r : rows) {
            BigDecimal val = (BigDecimal) r[1];
            if (val != null) {
                actualTotal = actualTotal.add(val);
            }
        }
        actualTotal = actualTotal.setScale(4, RoundingMode.HALF_UP);

        BigDecimal allowanceTotal = goal.getTargetDailyKg()
            .multiply(BigDecimal.valueOf(goal.getPeriodDays()))
            .setScale(4, RoundingMode.HALF_UP);

        boolean achieved = actualTotal.compareTo(allowanceTotal) <= 0;
        goal.setStatus(achieved ? GoalStatus.ACHIEVED : GoalStatus.FAILED);
        goal.setCompletedAt(Instant.now());
        goal.setFinalTotalKg(actualTotal);

        goalRepository.save(goal);
        log.info("Finalized goal {}: status={}, actualTotal={}, allowance={}",
            goal.getId(), goal.getStatus(), actualTotal, allowanceTotal);

        if (achieved) {
            notificationService.createNotification(
                goal.getUser(),
                NotificationType.GOAL_ACHIEVED,
                "Goal achieved: " + goal.getTitle(),
                "You completed your goal within the target allowance. Total emissions: " + actualTotal + " kg CO2e.",
                goal,
                "goal-achieved-" + goal.getId()
            );
            if (appEmailSender != null) {
                try {
                    appEmailSender.sendGoalAchievedCongratsEmail(
                        goal.getUser(),
                        goal.getTitle(),
                        goal.getTargetReductionPct(),
                        actualTotal,
                        allowanceTotal,
                        start,
                        end
                    );
                } catch (Exception ex) {
                    log.warn("Failed to send goal achieved email for goal {}: {}", goal.getId(), ex.getMessage());
                }
            }
        } else {
            notificationService.createNotification(
                goal.getUser(),
                NotificationType.GOAL_FAILED,
                "Goal completed: " + goal.getTitle(),
                "Your emissions exceeded the target allowance. Total emissions: " + actualTotal + " kg CO2e.",
                goal,
                "goal-failed-" + goal.getId()
            );
        }
    }

    public GoalProgressResponse evaluateGoalProgress(Goal goal, LocalDate today) {
        LocalDate evalDate = today.isAfter(goal.getEndDate()) ? goal.getEndDate() : today;
        List<Object[]> dailyRows = analyticsRepository.findDailyTotals(goal.getUser().getId(), goal.getStartDate(), evalDate);

        Map<LocalDate, BigDecimal> dailyMap = new HashMap<>();
        for (Object[] r : dailyRows) {
            LocalDate d = (LocalDate) r[0];
            BigDecimal val = (BigDecimal) r[1];
            dailyMap.put(d, val != null ? val : BigDecimal.ZERO);
        }

        BigDecimal todayTotal = dailyMap.getOrDefault(today, BigDecimal.ZERO);

        GoalProgressCalculator.GoalProgressResult res = calculator.calculate(
            goal,
            today,
            dailyMap,
            todayTotal,
            atRiskRatio,
            offTrackRatio
        );

        return new GoalProgressResponse(
            toResponse(goal),
            res.status(),
            res.daysElapsed(),
            res.daysLogged(),
            res.periodDays(),
            res.remainingDays(),
            res.expectedTotalKgCo2e(),
            res.actualTotalKgCo2e(),
            res.allowanceTotalKgCo2e(),
            res.projectedTotalKgCo2e(),
            res.projectedOnTrack(),
            res.remainingAllowanceKgCo2e(),
            res.dailyAllowanceFromNow(),
            res.dailyAllowanceAvailable(),
            res.todayActualKgCo2e(),
            res.todayTargetKgCo2e(),
            res.todayOnTrack(),
            res.weeklyProgress(),
            res.unloggedDaysNote()
        );
    }

    public GoalResponse toResponse(Goal g) {
        BigDecimal allowance = (g.getTargetDailyKg() != null && g.getPeriodDays() != null)
            ? g.getTargetDailyKg().multiply(BigDecimal.valueOf(g.getPeriodDays())).setScale(4, RoundingMode.HALF_UP)
            : g.getTargetEmissionKgCo2e();

        return new GoalResponse(
            g.getId(),
            g.getTitle(),
            g.getTargetReductionPct(),
            g.getStartDate(),
            g.getEndDate(),
            g.getPeriodDays(),
            g.getStatus(),
            g.getBaselineDailyKg(),
            g.getTargetDailyKg(),
            allowance,
            g.getFinalTotalKg(),
            g.getCompletedAt(),
            g.getCreatedAt(),
            g.getBaselineSource() != null ? g.getBaselineSource() : BaselineSource.HISTORY
        );
    }
}

