package com.sustainability.badge.listener;

import com.sustainability.activity.event.ActivityChangedEvent;
import com.sustainability.badge.service.BadgeService;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.Optional;

@Component
public class BadgeAwardListener {

    private static final Logger log = LoggerFactory.getLogger(BadgeAwardListener.class);

    private final BadgeService badgeService;
    private final UserRepository userRepository;

    public BadgeAwardListener(BadgeService badgeService, UserRepository userRepository) {
        this.badgeService = badgeService;
        this.userRepository = userRepository;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onActivityChanged(ActivityChangedEvent event) {
        try {
            log.debug("Evaluating badge awards for user: {} after activity change: {}", event.userId(), event.type());
            Optional<User> userOpt = userRepository.findById(event.userId());
            if (userOpt.isPresent()) {
                badgeService.evaluateBadgesForUser(userOpt.get());
            }
        } catch (Exception ex) {
            log.error("Failed to evaluate badges for user {}: {}", event.userId(), ex.getMessage(), ex);
        }
    }
}
