package com.sustainability.common;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

@Component
public class RateLimiter {

    private static final Logger log = LoggerFactory.getLogger(RateLimiter.class);

    private static final class MemoryBucket {
        volatile long expiresAtMillis;
        final AtomicInteger count = new AtomicInteger(0);

        MemoryBucket(long expiresAtMillis) {
            this.expiresAtMillis = expiresAtMillis;
        }
    }

    private final StringRedisTemplate redisTemplate;
    private final Map<String, MemoryBucket> fallbackBuckets = new ConcurrentHashMap<>();

    public RateLimiter(ObjectProvider<StringRedisTemplate> redisTemplateProvider) {
        this.redisTemplate = redisTemplateProvider.getIfAvailable();
    }

    public boolean allowRequest(String key, int maxRequests, Duration window) {
        if (redisTemplate != null) {
            try {
                String redisKey = "vayu:ratelimit:" + key;
                Long current = redisTemplate.opsForValue().increment(redisKey);
                if (current != null && current == 1L) {
                    redisTemplate.expire(redisKey, window);
                }
                if (current != null) {
                    return current <= maxRequests;
                }
            } catch (Exception ex) {
                log.debug("Redis rate limiter unavailable for key '{}', falling back to memory: {}", key, ex.getMessage());
            }
        }
        return allowInMemory(key, maxRequests, window);
    }

    private boolean allowInMemory(String key, int maxRequests, Duration window) {
        long now = System.currentTimeMillis();
        long windowMs = Math.max(1000L, window.toMillis());
        MemoryBucket bucket = fallbackBuckets.compute(key, (k, existing) -> {
            if (existing == null || existing.expiresAtMillis <= now) {
                return new MemoryBucket(now + windowMs);
            }
            return existing;
        });
        return bucket.count.incrementAndGet() <= maxRequests;
    }

    public void clearMemoryBuckets() {
        fallbackBuckets.clear();
    }
}
