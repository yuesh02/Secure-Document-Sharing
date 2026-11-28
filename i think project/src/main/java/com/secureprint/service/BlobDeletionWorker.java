package com.secureprint.service;

import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

@Service
public class BlobDeletionWorker {
    private final JdbcTemplate db;
    private final FileStorageService storage;
    public BlobDeletionWorker(JdbcTemplate db, FileStorageService storage) {
        this.db = db;
        this.storage = storage;
    }
    @Scheduled(fixedDelayString="${app.cleanup.interval-ms:60000}")
    public void drain() {
        var batch = db.queryForList("SELECT path FROM sp_blob_deletions ORDER BY queued_at LIMIT 100",String.class);
        for (String path : batch) {
            try {
                storage.delete(path);
                db.update("DELETE FROM sp_blob_deletions WHERE path=?",path);
            } catch (RuntimeException ex) {
                db.update("UPDATE sp_blob_deletions SET queued_at=CURRENT_TIMESTAMP(6) WHERE path=?",path);
                LoggerFactory.getLogger(getClass()).warn("Encrypted blob deletion will be retried",ex);
            }
        }
    }
}
