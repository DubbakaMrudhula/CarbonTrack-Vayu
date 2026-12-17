package com.sustainability.goal.listener;

import com.sustainability.activity.event.ActivityChangedEvent;
import com.sustainability.goal.dto.GoalProgressResponse;
import com.sustainability.goal.entity.Goal;
import com.sustainability.goal.entity.GoalStatus;
import com.sustainability.goal.repository.GoalRepository;
import com.sustainability.goal.service.GoalService;
import com.sustainability.notification.entity.NotificationType;
import com.sustainability.notification.service.NotificationService;
import com.sustainability.recommendation.dto.RecommendationsResponse;
import com.sustainability.recommendation.service.RecommendationService;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Optional;

@Component
public class GoalEvaluationListener {

    private static final Logger log = LoggerFactory.getLogger(GoalEvaluationListener.class);

    private final GoalRepository goalRepository;
    private final GoalService goalService;
    private final NotificationService notificationService;
    private final RecommendationService recommendationService;
    private final UserRepository userRepository;

    public GoalEvaluationListener(
        GoalRepository goalRepository,
        GoalService goalService,
        NotificationService notificationService,
        RecommendationService recommendationService,
        UserRepository userRepository
    ) {
        this.goalRepository = goalRepository;
        this.goalService = goalService;
        this.notificationService = notificationService;
        this.recommendationService = recommendationService;
        this.userRepository = userRepository;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onActivityChanged(ActivityChangedEvent event) {
        try {
            LocalDate today = LocalDate.now();
            Optional<User> userOpt = userRepository.findById(event.userId());
            if (userOpt.isEmpty()) {
                return;
            }
            User user = userOpt.get();

            Optional<Goal> activeOpt = goalRepository.findByUserIdAndStatus(user.getId(), GoalStatus.ACTIVE);
            if (activeOpt.isEmpty()) {
                return;
            }

            Goal goal = activeOpt.get();
            if (goal.getEndDate().isBefore(today)) {
                goalService.finalizeGoal(goal, today);
                return;
            }

            GoalProgressResponse progress = goalService.evaluateGoalProgress(goal, today);
            String status = progress.status();

            // Top recommendation tip for highest emission activity if available
            String tipAppendix = "";
            try {
                RecommendationsResponse rec = recommendationService.getRecommendations(30);
                if (rec.items() != null && !rec.items().isEmpty() && !rec.items().get(0).tips().isEmpty()) {
                    var topTip = rec.items().get(0).tips().get(0);
                    tipAppendix = " Suggested action: " + topTip.body();
                }
            } catch (Exception ex) {
                log.debug("No recommendation tip available for goal alert: {}", ex.getMessage());
            }

            // 1. Instant same-day pace evaluation (fires even during TOO_EARLY warm-up days)
            if (!progress.todayOnTrack()) {
                String dedupeKey = "goal-over-target-" + goal.getId() + "-" + today;
                String body = "Today emissions reached " + progress.todayActualKgCo2e()
                    + " kg CO2e, exceeding your daily target of " + progress.todayTargetKgCo2e()
                    + " kg CO2e." + tipAppendix;

                notificationService.createNotification(
                    user,
                    NotificationType.GOAL_OVER_TARGET,
                    "Daily goal target exceeded",
                    body,
                    goal,
                    dedupeKey
                );
            } else if (progress.todayActualKgCo2e() != null
                && progress.todayActualKgCo2e().compareTo(BigDecimal.ZERO) > 0) {
                String dedupeKey = "goal-daily-on-track-" + goal.getId() + "-" + today;
                String body = "Today emissions are " + progress.todayActualKgCo2e()
                    + " kg CO2e, within your daily target of " + progress.todayTargetKgCo2e()
                    + " kg CO2e.";

                notificationService.createNotification(
                    user,
                    NotificationType.GOAL_ON_TRACK,
                    "Daily goal check-in: On track today",
                    body,
                    goal,
                    dedupeKey
                );
            }

            // Skip multi-day AT_RISK / OFF_TRACK / halfway trend alerts until 3-day warm-up completes
            if ("TOO_EARLY".equals(status)) {
                return;
            }

            // 2. Correction alert: Status is AT_RISK or OFF_TRACK
            if ("AT_RISK".equals(status) || "OFF_TRACK".equals(status)) {
                String dedupeKey = "goal-status-" + goal.getId() + "-" + status + "-" + today;
                String body = "Goal '" + goal.getTitle() + "' is currently " + status.toLowerCase().replace('_', ' ')
                    + ". Actual total is " + progress.actualTotalKgCo2e() + " kg CO2e against an expected "
                    + progress.expectedTotalKgCo2e() + " kg CO2e." + tipAppendix;

                notificationService.createNotification(
                    user,
                    NotificationType.GOAL_OVER_TARGET,
                    "Goal status update: " + status.replace('_', ' '),
                    body,
                    goal,
                    dedupeKey
                );
            }

            // 3. Encouragement alert: On track
            if ("ON_TRACK".equals(status)) {
                // Check halfway point
                if (progress.daysElapsed() >= progress.periodDays() / 2) {
                    String dedupeKey = "goal-halfway-" + goal.getId();
                    String body = "You have reached the halfway point of your goal '" + goal.getTitle()
                        + "' while remaining on track with " + progress.actualTotalKgCo2e()
                        + " kg CO2e consumed of your " + progress.allowanceTotalKgCo2e() + " kg CO2e allowance.";

                    notificationService.createNotification(
                        user,
                        NotificationType.GOAL_ON_TRACK,
                        "Goal halfway milestone reached",
                        body,
                        goal,
                        dedupeKey
                    );
                }
            }

        } catch (Exception ex) {
            log.error("Failed to evaluate goal in GoalEvaluationListener: {}", ex.getMessage(), ex);
        }
    }
}
