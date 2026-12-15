package com.sustainability.analytics.listener;

import com.sustainability.activity.event.ActivityChangedEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

@Component
public class AnalyticsCacheEvictionListener {

    private static final Logger log = LoggerFactory.getLogger(AnalyticsCacheEvictionListener.class);

    public static final String CACHE_TOTALS = "analyticsTotals";
    public static final String CACHE_TREND = "analyticsTrend";
    public static final String CACHE_PERIOD_COMPARE = "analyticsPeriodCompare";
    public static final String CACHE_STREAK = "analyticsStreak";
    public static final String CACHE_BENCHMARK_PLATFORM = "benchmarkPlatform";
    public static final String CACHE_LEADERBOARD_GLOBAL = "leaderboardGlobal";
    public static final String CACHE_COMMUNITY_STATS = "communityStats";
    public static final String CACHE_COMMUNITY_CHALLENGE = "communityChallenge";
    public static final String CACHE_WRAPPED = "analyticsWrapped";
    public static final String CACHE_HEATMAP = "analyticsHeatmap";
    public static final String CACHE_FLOW = "analyticsFlow";
    public static final String CACHE_PUBLIC_FACTORS = "publicEmissionFactors";
    public static final String CACHE_GEO_SEARCH = "geoSearch";
    public static final String CACHE_GEO_ROUTE = "geoRoute";

    private final CacheManager cacheManager;

    public AnalyticsCacheEvictionListener(CacheManager cacheManager) {
        this.cacheManager = cacheManager;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onActivityChanged(ActivityChangedEvent event) {
        try {
            log.debug("Evicting analytics cache for user: {}", event.userId());
            evictCache(CACHE_TOTALS);
            evictCache(CACHE_TREND);
            evictCache(CACHE_PERIOD_COMPARE);
            evictCache(CACHE_STREAK);
            evictCache(CACHE_WRAPPED);
            evictCache(CACHE_HEATMAP);
            evictCache(CACHE_FLOW);
            evictCommunityAndLeaderboardCaches();
        } catch (Exception ex) {
            log.warn("Failed to evict analytics cache for user {}: {}", event.userId(), ex.getMessage());
        }
    }

    public void evictCommunityAndLeaderboardCaches() {
        evictCache(CACHE_LEADERBOARD_GLOBAL);
        evictCache(CACHE_COMMUNITY_STATS);
        evictCache(CACHE_COMMUNITY_CHALLENGE);
    }

    private void evictCache(String cacheName) {
        try {
            if (cacheManager != null) {
                Cache cache = cacheManager.getCache(cacheName);
                if (cache != null) {
                    cache.clear();
                }
            }
        } catch (Exception ex) {
            log.warn("Cache eviction skipped for '{}' (cache store unavailable): {}", cacheName, ex.getMessage());
        }
    }
}

