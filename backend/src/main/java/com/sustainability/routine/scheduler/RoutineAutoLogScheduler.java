package com.sustainability.routine.scheduler;

import com.sustainability.activity.repository.ActivityLogRepository;
import com.sustainability.config.AppProperties;
import com.sustainability.emission.entity.EmissionFactor;
import com.sustainability.emission.repository.EmissionFactorRepository;
import com.sustainability.routine.entity.Routine;
import com.sustainability.routine.repository.RoutineRepository;
import com.sustainability.routine.service.RoutineService;
import com.sustainability.user.entity.User;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Component
public class RoutineAutoLogScheduler {

    private static final Logger log = LoggerFactory.getLogger(RoutineAutoLogScheduler.class);

    private final RoutineRepository routineRepository;
    private final EmissionFactorRepository emissionFactorRepository;
    private final ActivityLogRepository activityLogRepository;
    private final RoutineService routineService;
    private final AppProperties appProperties;
    private final TransactionTemplate requiresNewTx;

    public RoutineAutoLogScheduler(
        RoutineRepository routineRepository,
        EmissionFactorRepository emissionFactorRepository,
        ActivityLogRepository activityLogRepository,
        RoutineService routineService,
        AppProperties appProperties,
        PlatformTransactionManager transactionManager
    ) {
        this.routineRepository = routineRepository;
        this.emissionFactorRepository = emissionFactorRepository;
        this.activityLogRepository = activityLogRepository;
        this.routineService = routineService;
        this.appProperties = appProperties;
        this.requiresNewTx = new TransactionTemplate(transactionManager);
        this.requiresNewTx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    @Scheduled(cron = "${app.routines.auto-log-cron:0 50 23 * * *}", zone = "${app.timezone:Asia/Kolkata}")
    public void runNightlyAutoLog() {
        processAutoLogForDate(routineService.todayInAppZone());
    }

    @EventListener(ApplicationReadyEvent.class)
    public void runOnStartupIfEnabled() {
        if (appProperties.getRoutines().isRunOnStartup()) {
            log.info("Development flag app.routines.run-on-startup is true; running routine auto-log once.");
            processAutoLogForDate(routineService.todayInAppZone());
        }
    }

    public int processAutoLogForDate(LocalDate targetDate) {
        List<Routine> candidates = routineRepository.findByActiveTrueAndAutoLogTrue();
        int loggedCount = 0;

        for (Routine routine : candidates) {
            if (!RoutineService.isDueOnDate(routine.getDaysOfWeek(), targetDate)) {
                continue;
            }
            User user = routine.getUser();
            if (user == null || !user.isEnabled()) {
                continue;
            }
            try {
                Boolean created = requiresNewTx.execute(status -> {
                    if (activityLogRepository.existsByRoutineIdAndLogDate(routine.getId(), targetDate)) {
                        log.warn("Skipping auto-log for routine {}: already logged for date", routine.getId());
                        return false;
                    }
                    Optional<EmissionFactor> factorOpt = emissionFactorRepository
                        .findByActivityTypeAndUnitAndActiveTrue(routine.getActivityType(), routine.getUnit())
                        .filter(EmissionFactor::isVerified);
                    if (factorOpt.isEmpty()) {
                        log.warn("Skipping auto-log for routine {}: factor inactive or unverified", routine.getId());
                        return false;
                    }
                    routineService.logRoutineForDate(user, routine, targetDate);
                    return true;
                });
                if (Boolean.TRUE.equals(created)) {
                    loggedCount++;
                }
            } catch (Exception ex) {
                log.warn("Skipping auto-log for routine {}: {}", routine.getId(), ex.getMessage());
            }
        }
        return loggedCount;
    }
}
