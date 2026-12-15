package com.sustainability.challenge.listener;

import com.sustainability.activity.event.ActivityChangedEvent;
import com.sustainability.challenge.service.ChallengeService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

@Component
public class ChallengeEvaluationListener {

    private static final Logger log = LoggerFactory.getLogger(ChallengeEvaluationListener.class);

    private final ChallengeService challengeService;

    public ChallengeEvaluationListener(ChallengeService challengeService) {
        this.challengeService = challengeService;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onActivityChanged(ActivityChangedEvent event) {
        try {
            challengeService.evaluateUserChallengesForWeek(event.userId(), event.logDate());
        } catch (Exception ex) {
            log.error("Failed to evaluate weekly challenges for user {}: {}", event.userId(), ex.getMessage(), ex);
        }
    }
}
