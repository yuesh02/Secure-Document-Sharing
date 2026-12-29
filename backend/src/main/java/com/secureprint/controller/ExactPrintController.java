package com.secureprint.controller;

import com.secureprint.entity.*;
import com.secureprint.exception.ConflictException;
import com.secureprint.repository.*;
import com.secureprint.service.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import java.util.*;

@RestController
@PreAuthorize("hasRole('USER')")
public class ExactPrintController {
    private final JdbcTemplate db;
    private final AccessPolicyRepository policies;
    private final DocumentVersionRepository versions;
    private final BlobStorage storage;
    private final PolicyGuard guard;
    private final AuditService audit;
    public ExactPrintController(JdbcTemplate db, AccessPolicyRepository policies, DocumentVersionRepository versions,
                                BlobStorage storage, PolicyGuard guard, AuditService audit) {
        this.db=db; this.policies=policies; this.versions=versions; this.storage=storage; this.guard=guard; this.audit=audit;
    }

    @org.springframework.beans.factory.annotation.Autowired private DeviceJobs jobs;
    public record Printer(String id,String shop,String printer,com.secureprint.agent.PrinterProfile profile) {}
    public record Grant(@NotNull UUID device,@Min(1) @Max(999) int copies, @jakarta.validation.constraints.Pattern(regexp=com.secureprint.agent.PrintSettings.FORMAT) String settings) {}

    public record Receipt(String transactionId,String filename,String version,String shop,String printer,int copies,
                          String status,int remaining,boolean accessClosed,boolean cleanupComplete,java.time.Instant releasedAt,String settings,int allowance) {}

    @GetMapping("/owners/me/print-receipts")
    public List<Receipt> receipts(@AuthenticationPrincipal Long owner,
            @RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="100") int size) {
        size=Math.max(1,Math.min(size,100));
        return db.query("""
                SELECT BIN_TO_UUID(r.transaction_id),d.filename,BIN_TO_UUID(r.authorized_version),u.name,
                r.authorized_printer,r.copies,CASE WHEN j.state='CLAIMED' AND j.updated_at < NOW()-INTERVAL 5 MINUTE
                THEN 'OUTCOME_UNKNOWN' ELSE j.state END, GREATEST(0,p.max_print_count-p.current_print_count),
                (p.revoked OR p.expiry_timestamp<=UTC_TIMESTAMP(6) OR p.current_print_count>=p.max_print_count),
                (d.deleted AND NOT EXISTS (SELECT 1 FROM sp_document_keys k WHERE k.document_id=d.id)
                 AND NOT EXISTS (SELECT 1 FROM sp_document_versions v JOIN sp_blob_deletions b
                   ON b.path=v.encrypted_path WHERE v.document_id=d.id)), r.released_at,r.settings,p.max_print_count
                FROM sp_action_requests r JOIN sp_documents d ON d.id=r.document_id
                JOIN sp_access_policies p ON p.id=r.policy_id JOIN sp_users u ON u.id=r.requested_by
                JOIN sp_device_jobs j ON j.request_id=r.id WHERE d.owner_id=? AND r.transaction_id IS NOT NULL
                ORDER BY r.released_at DESC,r.id LIMIT ? OFFSET ?
                """,(r,n)->new Receipt(r.getString(1),r.getString(2),r.getString(3),r.getString(4),r.getString(5),
                r.getInt(6),r.getString(7),r.getInt(8),r.getBoolean(9),r.getBoolean(10),r.getTimestamp(11).toInstant(),r.getString(12),r.getInt(13)),owner,size,(long)size*Math.max(page,0));
    }

    public record Progress(String state, String shop, String printer, Integer copies, String settings) {}

    @GetMapping("/documents/{id}/progress")
    public List<Progress> progress(@AuthenticationPrincipal Long owner, @PathVariable UUID id) {
        return db.query("""
            SELECT CASE WHEN j.state='QUEUED' AND j.expires_at<=CURRENT_TIMESTAMP THEN 'EXPIRED'
                WHEN j.state='CLAIMED' AND j.updated_at<NOW()-INTERVAL 5 MINUTE THEN 'OUTCOME_UNKNOWN'
                ELSE COALESCE(j.state,r.status) END,u.name,r.authorized_printer,r.copies,r.settings
            FROM sp_documents d JOIN sp_action_requests r ON r.document_id=d.id
            JOIN sp_users u ON u.id=r.requested_by LEFT JOIN sp_device_jobs j ON j.request_id=r.id
            WHERE d.id=UUID_TO_BIN(?) AND d.owner_id=? AND NOT d.deleted
            UNION ALL
            SELECT 'PREAUTHORIZED',u.name,w.printer,g.copies,g.settings FROM sp_documents d
            JOIN sp_access_policies p ON d.id=p.document_id
            JOIN sp_exact_print_grants g ON g.policy_id=p.id JOIN sp_print_devices w ON w.id=g.device_id
            JOIN sp_users u ON u.id=w.shop_id WHERE d.id=UUID_TO_BIN(?) AND d.owner_id=? AND NOT d.deleted
            AND NOT p.revoked AND p.expiry_timestamp>UTC_TIMESTAMP(6) AND NOT w.revoked
            """,(r,n)->new Progress(r.getString(1),r.getString(2),r.getString(3),r.getInt(4),r.getString(5)),
            id.toString(),owner,id.toString(),owner);
    }

    @GetMapping("/print-directory")
    public List<Printer> directory() {
        return db.query("""
                SELECT d.id,u.name,d.printer,d.copy_limit,d.features FROM sp_print_devices d JOIN sp_users u ON u.id=d.shop_id
                WHERE d.revoked=false AND d.pairing_hash IS NULL AND d.printer_ready AND d.last_seen>NOW()-INTERVAL 1 MINUTE AND u.status='ACTIVE' AND u.role='PRINT_SHOP' ORDER BY u.name,d.printer
                """,(r,n)->new Printer(r.getString(1),r.getString(2),r.getString(3),com.secureprint.agent.PrinterProfile.from(true,r.getInt(4),r.getString(5))));
    }

    @DeleteMapping("/policies/{id}/exact-grant")
    @Transactional
    public void cancelGrant(@AuthenticationPrincipal Long owner,@PathVariable UUID id) {
        var policy=policies.lockPolicy(id).filter(p->p.getDocument().getOwner().getId().equals(owner))
                .orElseThrow(()->new ConflictException("Policy unavailable"));
        if(db.update("DELETE FROM sp_exact_print_grants WHERE policy_id=UUID_TO_BIN(?)",id.toString())!=1)
            throw new ConflictException("Advance approval already used or cancelled. Refresh job status.");
        audit.record(policy.getDocument().getOwner(),policy.getDocument(),AuditAction.REQUEST_REJECTED,
                "Unused advance approval cancelled");
    }

    @PostMapping("/policies/{id}/exact-grant")
    @Transactional
    public void authorize(@AuthenticationPrincipal Long owner,@PathVariable UUID id,@Valid @RequestBody Grant grant) {
        var policy=policies.lockPolicy(id).filter(p->p.getDocument().getOwner().getId().equals(owner)
                && !p.isRevoked() && !p.getDocument().isDeleted()).orElseThrow(()->new ConflictException("Policy unavailable"));
        guard.check(policy,PolicyAction.PRINT);
        if(grant.copies()>policy.getMaxPrintCount()-policy.getCurrentPrintCount())
            throw new ConflictException("Insufficient remaining copies");
        var version=versions.findByDocumentAndStatus(policy.getDocument(),VersionStatus.ACTIVE).orElseThrow();
        var digest=ActionRequest.contentDigest(storage.read(version.getEncryptedPath()));
        jobs.requireSupport(grant.device().toString(),grant.copies(),grant.settings());
        if(directory().stream().noneMatch(d->d.id().equals(grant.device().toString())))
            throw new ConflictException("Workstation unavailable");
        db.update("""
                INSERT INTO sp_exact_print_grants(policy_id,device_id,version_id,content_digest,copies,settings)
                VALUES(UUID_TO_BIN(?),?,UUID_TO_BIN(?),?,?,?) ON DUPLICATE KEY UPDATE
                device_id=VALUES(device_id),version_id=VALUES(version_id),content_digest=VALUES(content_digest),copies=VALUES(copies),settings=VALUES(settings)
                """,id.toString(),grant.device().toString(),version.getId().toString(),digest,grant.copies(),com.secureprint.agent.PrintSettings.normalize(grant.settings()));
        audit.record(policy.getDocument().getOwner(),policy.getDocument(),AuditAction.REQUEST_APPROVED,
                "Exact grant for device "+grant.device()+", version "+version.getId()+", copies "+grant.copies());
    }
}
