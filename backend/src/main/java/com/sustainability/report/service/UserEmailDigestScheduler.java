package com.sustainability.report.service;

import com.sustainability.config.AppProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class UserEmailDigestScheduler {

    private static final Logger log = LoggerFactory.getLogger(UserEmailDigestScheduler.class);

    private final UserEmailDigestService digestService;
    private final AppProperties appProperties;

    public UserEmailDigestScheduler(UserEmailDigestService digestService, AppProperties appProperties) {
        this.digestService = digestService;
        this.appProperties = appProperties;
    }

    @Scheduled(cron = "${app.digests.cron:0 15 8 * * *}", zone = "${app.timezone:Asia/Kolkata}")
    public void runDailyDigestSweep() {
        if (appProperties.getDigests() != null && !appProperties.getDigests().isEnabled()) {
            return;
        }
        int sent = digestService.runScheduledDigests();
        if (sent > 0) {
            log.info("Scheduled email digest run sent {} report email(s).", sent);
        }
    }
}
