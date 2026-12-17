package com.sustainability.goal.scheduler;

import com.sustainability.goal.entity.Goal;
import com.sustainability.goal.entity.GoalStatus;
import com.sustainability.goal.repository.GoalRepository;
import com.sustainability.goal.service.GoalService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

@Component
public class GoalStatusScheduler {

    private static final Logger log = LoggerFactory.getLogger(GoalStatusScheduler.class);

    private final GoalRepository goalRepository;
    private final GoalService goalService;

    public GoalStatusScheduler(GoalRepository goalRepository, GoalService goalService) {
        this.goalRepository = goalRepository;
        this.goalService = goalService;
    }

    @Scheduled(cron = "${app.goals.cleanup-cron:0 10 0 * * *}")
    @Transactional
    public void finalizeExpiredGoals() {
        LocalDate today = LocalDate.now();
        log.info("Running GoalStatusScheduler to check expired goals on {}", today);

        List<Goal> expiredGoals = goalRepository.findByStatusAndEndDateBefore(GoalStatus.ACTIVE, today);
        log.info("Found {} active goals past end date to finalize", expiredGoals.size());

        for (Goal g : expiredGoals) {
            try {
                goalService.finalizeGoal(g, today);
            } catch (Exception ex) {
                log.error("Failed to finalize goal {} in scheduler: {}", g.getId(), ex.getMessage(), ex);
            }
        }
    }
}

