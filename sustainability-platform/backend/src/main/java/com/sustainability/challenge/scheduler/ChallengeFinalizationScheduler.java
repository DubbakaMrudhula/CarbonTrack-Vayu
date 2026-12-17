package com.sustainability.challenge.scheduler;

import com.sustainability.challenge.service.ChallengeService;
import com.sustainability.config.AppProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.ZoneId;

@Component
public class ChallengeFinalizationScheduler {

    private static final Logger log = LoggerFactory.getLogger(ChallengeFinalizationScheduler.class);

    private final ChallengeService challengeService;
    private final AppProperties appProperties;

    public ChallengeFinalizationScheduler(ChallengeService challengeService, AppProperties appProperties) {
        this.challengeService = challengeService;
        this.appProperties = appProperties;
    }

    @Scheduled(
        cron = "${app.challenges.finalize-cron:0 20 0 * * *}",
        zone = "${app.timezone:Asia/Kolkata}"
    )
    public void finalizeLastWeekChallenges() {
        LocalDate today = LocalDate.now(ZoneId.of(appProperties.getTimezone()));
        int count = challengeService.finalizeEndedChallenges(today);
        if (count > 0) {
            log.info("Finalized {} ended weekly challenges as of {}", count, today);
        }
    }
}
