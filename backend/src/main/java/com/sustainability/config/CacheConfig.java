package com.sustainability.config;

import com.sustainability.analytics.listener.AnalyticsCacheEvictionListener;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.CachingConfigurer;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.cache.interceptor.CacheErrorHandler;
import org.springframework.cache.support.NoOpCacheManager;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.cache.RedisCacheConfiguration;
import org.springframework.data.redis.cache.RedisCacheManager;
import org.springframework.data.redis.connection.RedisConnectionFactory;

import java.time.Duration;
import java.util.Map;

@Configuration
@EnableCaching
public class CacheConfig implements CachingConfigurer {

    private static final Logger log = LoggerFactory.getLogger(CacheConfig.class);

    @Bean
    public CacheManager cacheManager(
        @Value("${app.cache.enabled:true}") boolean cacheEnabled,
        @Value("${app.cache.ttl-minutes:10}") long ttlMinutes,
        @Value("${app.cache.key-prefix:vayu:}") String keyPrefix,
        ObjectProvider<RedisConnectionFactory> connectionFactoryProvider
    ) {
        RedisConnectionFactory connectionFactory = connectionFactoryProvider.getIfAvailable();

        if (!cacheEnabled || connectionFactory == null) {
            log.info("Application cache is disabled or Redis connection factory is unavailable. Using NoOpCacheManager.");
            return new NoOpCacheManager();
        }

        try {
            RedisCacheConfiguration cacheConfig = RedisCacheConfiguration.defaultCacheConfig()
                .entryTtl(Duration.ofMinutes(ttlMinutes))
                .prefixCacheNameWith(keyPrefix)
                .disableCachingNullValues();

            RedisCacheConfiguration shortTtlConfig = RedisCacheConfiguration.defaultCacheConfig()
                .entryTtl(Duration.ofMinutes(5))
                .prefixCacheNameWith(keyPrefix)
                .disableCachingNullValues();

            RedisCacheConfiguration geoSearchTtlConfig = RedisCacheConfiguration.defaultCacheConfig()
                .entryTtl(Duration.ofHours(6))
                .prefixCacheNameWith(keyPrefix)
                .disableCachingNullValues();

            RedisCacheConfiguration geoRouteTtlConfig = RedisCacheConfiguration.defaultCacheConfig()
                .entryTtl(Duration.ofHours(24))
                .prefixCacheNameWith(keyPrefix)
                .disableCachingNullValues();

            Map<String, RedisCacheConfiguration> perCache = Map.of(
                AnalyticsCacheEvictionListener.CACHE_LEADERBOARD_GLOBAL, shortTtlConfig,
                AnalyticsCacheEvictionListener.CACHE_COMMUNITY_CHALLENGE, shortTtlConfig,
                AnalyticsCacheEvictionListener.CACHE_WRAPPED, cacheConfig,
                AnalyticsCacheEvictionListener.CACHE_HEATMAP, cacheConfig,
                AnalyticsCacheEvictionListener.CACHE_FLOW, cacheConfig,
                AnalyticsCacheEvictionListener.CACHE_PUBLIC_FACTORS, cacheConfig,
                AnalyticsCacheEvictionListener.CACHE_GEO_SEARCH, geoSearchTtlConfig,
                AnalyticsCacheEvictionListener.CACHE_GEO_ROUTE, geoRouteTtlConfig
            );

            return RedisCacheManager.builder(connectionFactory)
                .cacheDefaults(cacheConfig)
                .withInitialCacheConfigurations(perCache)
                .build();
        } catch (Exception ex) {
            log.warn("Failed to initialize RedisCacheManager: {}. Falling back to NoOpCacheManager.", ex.getMessage());
            return new NoOpCacheManager();
        }
    }

    @Override
    public CacheErrorHandler errorHandler() {
        return new CacheErrorHandler() {
            @Override
            public void handleCacheGetError(RuntimeException exception, Cache cache, Object key) {
                log.warn("Redis cache GET error for key '{}' in cache '{}': {}. Falling back to database.",
                    key, cache != null ? cache.getName() : "unknown", exception.getMessage());
            }

            @Override
            public void handleCachePutError(RuntimeException exception, Cache cache, Object key, Object value) {
                log.warn("Redis cache PUT error for key '{}' in cache '{}': {}. Proceeding without cache write.",
                    key, cache != null ? cache.getName() : "unknown", exception.getMessage());
            }

            @Override
            public void handleCacheEvictError(RuntimeException exception, Cache cache, Object key) {
                log.warn("Redis cache EVICT error for key '{}' in cache '{}': {}. Proceeding.",
                    key, cache != null ? cache.getName() : "unknown", exception.getMessage());
            }

            @Override
            public void handleCacheClearError(RuntimeException exception, Cache cache) {
                log.warn("Redis cache CLEAR error in cache '{}': {}. Proceeding.",
                    cache != null ? cache.getName() : "unknown", exception.getMessage());
            }
        };
    }
}

