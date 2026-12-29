package com.secureprint.service;

import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

@Service
public class OperationsMonitor {
    private final JdbcTemplate db;
    public OperationsMonitor(JdbcTemplate db) { this.db=db; }

    public record Health(long deliveriesForReview,long pendingDeletions,long staleUploads) {}
    public Health snapshot() {
        return db.queryForObject("""
            SELECT (SELECT COUNT(*) FROM sp_device_jobs WHERE state IN ('FAILED','OUTCOME_UNKNOWN')
              OR (state='CLAIMED' AND updated_at<NOW()-INTERVAL 5 MINUTE)),
              (SELECT COUNT(*) FROM sp_blob_deletions),
              (SELECT COUNT(*) FROM sp_upload_intents WHERE created_at<NOW()-INTERVAL 10 MINUTE)
            """,(rs,n)->new Health(rs.getLong(1),rs.getLong(2),rs.getLong(3)));
    }

    @Scheduled(fixedDelayString="${app.operations.interval-ms:300000}")
    public void check() {
        var status=snapshot();
        if(status.deliveriesForReview()>0 || status.pendingDeletions()>0 || status.staleUploads()>0)
            LoggerFactory.getLogger(getClass()).warn("PrintShare operational alert {}",status);
        db.update("DELETE FROM sp_rate_windows WHERE expires_at<NOW() LIMIT 5000");
        db.update("DELETE FROM sp_retry_keys WHERE created_at<NOW()-INTERVAL 24 HOUR LIMIT 5000");
        db.update("DELETE FROM sp_account_links WHERE expires_at<NOW() LIMIT 5000");
        db.update("DELETE FROM sp_credential_attempts WHERE updated_at<NOW()-INTERVAL 24 HOUR LIMIT 5000");
        db.update("DELETE FROM sp_audit_logs WHERE timestamp<NOW()-INTERVAL 90 DAY LIMIT 5000");
    }
}
