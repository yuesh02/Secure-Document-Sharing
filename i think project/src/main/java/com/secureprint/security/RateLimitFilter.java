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
    @Value("${app.rate-limit.window-seconds:60}") private int windowSeconds;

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
        String key = request.getRemoteAddr() + ":" + request.getRequestURI().replaceAll("/[a-fA-F0-9-]{36}/","/id/");
        if (!limiter.tryAcquire(key)) {
            response.setStatus(429);
            response.setContentType("application/json");
            response.setHeader("Retry-After", Integer.toString(windowSeconds));
            new ObjectMapper().writeValue(response.getOutputStream(), Map.of(
                    "timestamp", Instant.now().toString(), "status", 429, "code", "RATE_LIMITED",
                    "message", "Too many requests", "path", request.getRequestURI()));
            return;
        }
        chain.doFilter(request, response);
    }

    private boolean isLimited(HttpServletRequest request) {
        if ("POST".equals(request.getMethod()) && "/auth/login".equals(request.getRequestURI())) return true;
        if ("DELETE".equals(request.getMethod()) && "/account".equals(request.getRequestURI())) return true;
        if (!"POST".equals(request.getMethod())) return false;
        String path = request.getRequestURI();
        return "/agent/pair".equals(path) || path.startsWith("/auth/account/") || "/auth/signup".equals(path) || "/auth/refresh".equals(path) || "/documents".equals(path) || "/requests".equals(path) || path.endsWith("/preview") || path.endsWith("/dispatch") || path.endsWith("/policy");
    }

}
