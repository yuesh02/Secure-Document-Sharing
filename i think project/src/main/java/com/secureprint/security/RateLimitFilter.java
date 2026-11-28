package com.secureprint.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
public class RateLimitFilter extends OncePerRequestFilter {
    private final RateLimiter limiter;

    public RateLimitFilter(RateLimiter limiter) {
        this.limiter = limiter;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        if (!isLimited(request)) {
            chain.doFilter(request, response);
            return;
        }
        String key = request.getRemoteAddr() + ":" + request.getRequestURI();
        if (!limiter.tryAcquire(key)) {
            response.setStatus(429);
            response.setContentType("application/json");
            response.setHeader("Retry-After", "60");
            new ObjectMapper().writeValue(response.getOutputStream(), Map.of(
                    "timestamp", Instant.now(), "status", 429, "code", "RATE_LIMITED",
                    "message", "Too many requests", "path", request.getRequestURI()));
            return;
        }
        chain.doFilter(request, response);
    }

    private boolean isLimited(HttpServletRequest request) {
        if ("POST".equals(request.getMethod()) && "/auth/login".equals(request.getRequestURI())) return true;
        if (!"POST".equals(request.getMethod())) return false;
        String path = request.getRequestURI();
        return path.startsWith("/auth/account/") || "/auth/signup".equals(path) || "/auth/refresh".equals(path) || "/documents".equals(path) || "/requests".equals(path) || "/requests/edit".equals(path)
                || "/access/view".equals(path) || "/access/download".equals(path);
    }

}
