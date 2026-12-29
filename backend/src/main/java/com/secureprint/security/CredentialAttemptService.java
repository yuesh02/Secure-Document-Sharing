package com.secureprint.security;

import java.time.Duration;
import java.time.Clock;
import java.time.Instant;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CredentialAttemptService {
    private final JdbcTemplate jdbc;
    private final Clock clock;
    private final int maxFailures = 5;
    private final Duration lockout = Duration.ofMinutes(15);

    public CredentialAttemptService(JdbcTemplate jdbc, Clock clock) {
        this.jdbc = jdbc;
        this.clock = clock;
    }

    public boolean isLocked(String subject, String ipAddress, String endpoint) {
        return jdbc.query("""
                SELECT locked_until FROM sp_credential_attempts
                WHERE subject_key = ? AND ip_address = ? AND endpoint = ?
                """, rs -> rs.next() && rs.getTimestamp(1) != null
                        && rs.getTimestamp(1).toInstant().isAfter(Instant.now(clock)),
                subject, ipAddress, endpoint);
    }

    @Transactional(propagation=org.springframework.transaction.annotation.Propagation.REQUIRES_NEW)
    public void recordFailure(String subject, String ipAddress, String endpoint) {
        jdbc.update("""
            INSERT INTO sp_credential_attempts
                (subject_key, ip_address, endpoint, failure_count, locked_until, updated_at)
            VALUES (?, ?, ?, 1, NULL, CURRENT_TIMESTAMP(6))
            ON DUPLICATE KEY UPDATE
                failure_count = failure_count + 1,
                locked_until = CASE
                    WHEN failure_count >= ? THEN DATE_ADD(CURRENT_TIMESTAMP(6), INTERVAL 15 MINUTE)
                    ELSE locked_until
                END,
                updated_at = CURRENT_TIMESTAMP(6)
            """, subject, ipAddress, endpoint, maxFailures);
    }

    @Transactional
    public void recordSuccess(String subject, String ipAddress, String endpoint) {
        jdbc.update("DELETE FROM sp_credential_attempts WHERE subject_key = ? AND ip_address = ? AND endpoint = ?",
                subject, ipAddress, endpoint);
    }
}
