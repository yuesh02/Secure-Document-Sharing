package com.secureprint.service;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;


@Service
public class UploadJournal {
    private final JdbcTemplate db;
    public UploadJournal(JdbcTemplate db) {
        this.db=db;
    }

    @Transactional(propagation=Propagation.REQUIRES_NEW)
    public void reserve(String path) {
        db.update("INSERT INTO sp_upload_intents(path) VALUES (?)",path);
    }

    // The delete locks the row until the document commits. Rollback restores the cleanup intent.
    @Transactional(propagation=Propagation.MANDATORY)
    public void attach(String path) {
        if (db.update("DELETE FROM sp_upload_intents WHERE path=?",path)!=1)
            throw new IllegalStateException("Missing upload reservation");
    }

    @Scheduled(fixedDelayString="${app.cleanup.interval-ms:60000}")
    @Transactional
    public void recover() {
        var paths=db.queryForList("""
            SELECT path FROM sp_upload_intents WHERE created_at<NOW()-INTERVAL 10 MINUTE
            ORDER BY created_at LIMIT 100 FOR UPDATE SKIP LOCKED
            """,String.class);
        for (String path:paths) {
            db.update("INSERT IGNORE INTO sp_blob_deletions(path) VALUES (?),(?)",path,path+".tmp");
            db.update("DELETE FROM sp_upload_intents WHERE path=?",path);
        }
    }
}
