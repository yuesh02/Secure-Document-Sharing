package com.secureprint.controller;

import com.secureprint.exception.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
public class AccountDeletionController {
    private final JdbcTemplate db;
    private final PasswordEncoder passwords;
    public AccountDeletionController(JdbcTemplate db,PasswordEncoder passwords) {
        this.db=db; this.passwords=passwords;
    }

    public record Confirmation(@NotBlank @Size(max=72) String password) {}

    @DeleteMapping("/account")
    @PreAuthorize("hasAnyRole('USER','PRINT_SHOP')")
    @ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
    @Transactional
    public void erase(@AuthenticationPrincipal Long actor,@Valid @RequestBody Confirmation input) {
        var hashes=db.queryForList("SELECT password_hash FROM sp_users WHERE id=? AND status='ACTIVE' FOR UPDATE",
                String.class,actor);
        if(hashes.isEmpty() || !passwords.matches(input.password(),hashes.get(0)))
            throw new UnauthorizedException("Authentication failed");

        db.queryForList("SELECT id FROM sp_documents WHERE owner_id=? FOR UPDATE",actor);
        db.update("UPDATE sp_print_devices SET revoked=true WHERE shop_id=?",actor);
        var open=db.queryForList("""
            SELECT j.id FROM sp_device_jobs j JOIN sp_action_requests r ON j.request_id=r.id
            JOIN sp_documents d ON d.id=r.document_id
            WHERE (d.owner_id=? OR r.requested_by=?) AND j.state IN ('CLAIMED','FAILED','OUTCOME_UNKNOWN')
            FOR UPDATE
            """,actor,actor);
        if(!open.isEmpty()) throw new ConflictException("Wait for printer confirmation or delivery review");

        db.update("""
            INSERT IGNORE INTO sp_blob_deletions(path)
            SELECT v.encrypted_path FROM sp_document_versions v JOIN sp_documents d ON d.id=v.document_id
            WHERE d.owner_id=?
            """,actor);
        db.update("DELETE k FROM sp_document_keys k JOIN sp_documents d ON d.id=k.document_id WHERE d.owner_id=?",actor);
        db.update("""
            DELETE g FROM sp_exact_print_grants g JOIN sp_access_policies p ON p.id=g.policy_id
            JOIN sp_documents d ON d.id=p.document_id JOIN sp_print_devices w ON w.id=g.device_id
            WHERE d.owner_id=? OR w.shop_id=?
            """,actor,actor);
        db.update("""
            UPDATE sp_access_policies p JOIN sp_documents d ON d.id=p.document_id
            SET p.revoked=true,p.token=NULL,p.token_hash=NULL,p.token_ciphertext=NULL,
                p.manual_hash=NULL,p.manual_ciphertext=NULL WHERE d.owner_id=?
            """,actor);
        db.update("""
            UPDATE sp_action_requests r JOIN sp_documents d ON d.id=r.document_id
            SET r.decision_note=NULL,r.status=IF(r.status IN ('APPROVED','PENDING'),'REJECTED',r.status)
            WHERE d.owner_id=? OR r.requested_by=?
            """,actor,actor);
        db.update("UPDATE sp_documents SET deleted=true,deleted_at=COALESCE(deleted_at,NOW()),filename='Deleted' WHERE owner_id=?",actor);
        db.update("DELETE FROM sp_account_links WHERE user_id=?",actor);
        db.update("DELETE FROM sp_refresh_sessions WHERE user_id=?",actor);
        db.update("DELETE FROM sp_retry_keys WHERE actor_id=?",actor);
        db.update("DELETE FROM sp_credential_attempts WHERE subject_key=(SELECT email FROM sp_users WHERE id=?)",actor);
        db.update("UPDATE sp_audit_logs SET details='Account erased' WHERE actor_id=? OR document_id IN (SELECT id FROM sp_documents WHERE owner_id=?)",actor,actor);
        db.update("INSERT INTO sp_erased_accounts(user_id) VALUES(?)",actor);
        db.update("""
            UPDATE sp_users SET name='Deleted account',email=?,password_hash='!',status='DISABLED',
            email_verified=false,session_version=session_version+1 WHERE id=?
            """,UUID.randomUUID()+"@deleted.invalid",actor);
    }
}
