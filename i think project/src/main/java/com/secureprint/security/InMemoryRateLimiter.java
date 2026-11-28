package com.secureprint.security;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class InMemoryRateLimiter implements RateLimiter {
    private final int limit;
    private final long windowMillis;
    private final Map<String, Window> windows = new ConcurrentHashMap<>();

    public InMemoryRateLimiter(@Value("${app.rate-limit.requests:20}") int limit,
                               @Value("${app.rate-limit.window-seconds:60}") long windowSeconds) {
        this.limit = limit;
        this.windowMillis = windowSeconds * 1000L;
    }

    @Override
    public boolean tryAcquire(String key) {
        long now = System.currentTimeMillis();
        Window window = windows.compute(key, (ignored, current) ->
                current == null || now - current.startedAt >= windowMillis
                        ? new Window(now) : current);
        return window.count.incrementAndGet() <= limit;
    }

    private static final class Window {
        private final long startedAt;
        private final AtomicInteger count = new AtomicInteger();
        private Window(long startedAt) { this.startedAt = startedAt; }
    }
}
