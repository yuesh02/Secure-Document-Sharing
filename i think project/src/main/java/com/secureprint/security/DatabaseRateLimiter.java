package com.secureprint.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class DatabaseRateLimiter implements RateLimiter {
    private final JdbcTemplate db;
    private final int limit, seconds;

    public DatabaseRateLimiter(JdbcTemplate db, @Value("${app.rate-limit.requests}") int limit,
            @Value("${app.rate-limit.window-seconds}") int seconds) {
        if(limit<1 || seconds<1) throw new IllegalArgumentException("Invalid rate limits");
        this.db=db; this.limit=limit; this.seconds=seconds;
    }

    @Override @Transactional
    public boolean tryAcquire(String key) {
        db.update("""
            INSERT INTO sp_rate_windows(bucket,expires_at,hits)
            VALUES (UNHEX(SHA2(?,256)),TIMESTAMPADD(SECOND,?,NOW(6)),1)
            ON DUPLICATE KEY UPDATE hits=IF(expires_at<=NOW(6),1,hits+1),
            expires_at=IF(expires_at<=NOW(6),TIMESTAMPADD(SECOND,?,NOW(6)),expires_at)
            """,key,seconds,seconds);
        return db.queryForObject("SELECT hits FROM sp_rate_windows WHERE bucket=UNHEX(SHA2(?,256))",
                Integer.class,key)<=limit;
    }
}
