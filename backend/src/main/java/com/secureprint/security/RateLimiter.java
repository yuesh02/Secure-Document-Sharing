package com.secureprint.security;

public interface RateLimiter {
    boolean tryAcquire(String key);
}
