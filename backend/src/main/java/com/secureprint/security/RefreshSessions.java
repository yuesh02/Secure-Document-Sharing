package com.secureprint.security;

import com.secureprint.dto.AuthResponse;
import com.secureprint.entity.UserStatus;
import com.secureprint.exception.UnauthorizedException;
import com.secureprint.repository.UserRepository;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.scheduling.annotation.Scheduled;
import java.security.SecureRandom;
import java.util.Base64;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.nio.charset.StandardCharsets;

@Service
public class RefreshSessions {
    private final JdbcTemplate jdbc;
    private final JwtService jwt;
    private final UserRepository users;
    private final SecureRandom random = new SecureRandom();

    public RefreshSessions(JdbcTemplate jdbc, JwtService jwt, UserRepository users) {
        this.jdbc = jdbc;
        this.jwt = jwt;
        this.users = users;
    }

    public AuthResponse start(long userId, AuthResponse access) {
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        jdbc.update("INSERT INTO sp_refresh_sessions VALUES (?, ?, CURRENT_TIMESTAMP + INTERVAL 7 DAY)",
                hash(token), userId);
        return new AuthResponse(access.token(), access.expiresInSeconds(), token);
    }

    @Transactional
    public AuthResponse rotate(String token) {
        byte[] hash = hash(token);
        var ids = jdbc.queryForList("SELECT user_id FROM sp_refresh_sessions WHERE token_hash=? AND expires_at>CURRENT_TIMESTAMP FOR UPDATE", Long.class, hash);
        if (ids.isEmpty()) throw new UnauthorizedException("Session expired");
        var user = users.findById(ids.get(0)).filter(u -> u.getStatus() == UserStatus.ACTIVE)
                .orElseThrow(() -> new UnauthorizedException("Session expired"));
        revoke(token);
        return start(user.getId(), new AuthResponse(jwt.issue(user), jwt.lifetimeSeconds()));
    }

    private byte[] hash(String token) {
        try { return MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.US_ASCII)); }
        catch (NoSuchAlgorithmException ex) { throw new IllegalStateException(ex); }
    }

    @Transactional
    public void revokeAll(long userId) {
        jdbc.update("UPDATE sp_users SET session_version=session_version+1 WHERE id=?",userId);
        jdbc.update("DELETE FROM sp_refresh_sessions WHERE user_id=?",userId);
    }

    public void revoke(String token) {
        jdbc.update("DELETE FROM sp_refresh_sessions WHERE token_hash=?", hash(token));
    }

    @Scheduled(fixedDelay = 3600000)
    public void expire() {
        jdbc.update("DELETE FROM sp_refresh_sessions WHERE expires_at<=CURRENT_TIMESTAMP");
    }
}


