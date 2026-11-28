package com.secureprint.service;

import com.secureprint.dto.ReleasedDocument;
import com.secureprint.exception.*;
import com.secureprint.repository.UserRepository;
import com.secureprint.entity.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.security.*;
import java.nio.charset.StandardCharsets;
import java.util.*;

@Service
public class DeviceJobs {
    public record Device(String id,String printer) {}
    public record Enrollment(String id,String secret) {}
    public record Job(String id,String state) {}
    public record Payload(String id,String printer,ReleasedDocument pdf) {}
    private record Identity(String id,long shop,String printer) {}
    private final JdbcTemplate db;
    private final AccessService access;
    private final UserRepository users;
    private final com.secureprint.repository.AccessPolicyRepository policies;
    private final java.time.Clock clock;
    public DeviceJobs(JdbcTemplate db, AccessService access, UserRepository users, com.secureprint.repository.AccessPolicyRepository policies, java.time.Clock clock) {
        this.db=db; this.access=access; this.users=users; this.policies=policies; this.clock=clock;
    }
    private static byte[] digest(String secret) {
        try { return MessageDigest.getInstance("SHA-256").digest(secret.getBytes(StandardCharsets.US_ASCII)); }
        catch(NoSuchAlgorithmException e){throw new IllegalStateException(e);}
    }
    @org.springframework.beans.factory.annotation.Value("${SECUREPRINT_APPROVED_PRINTERS:}")
    private String approvedPrinters;
    private boolean approvedPrinter(String printer) {
        return Arrays.stream(approvedPrinters.split(";")).map(String::trim).anyMatch(printer::equals);
    }
    public Enrollment register(long shop,String printer) {
        if (!approvedPrinter(printer)) throw new ConflictException("Printer is outside the configured workstation allow-list");
        users.findById(shop).filter(u->u.getRole()==Role.PRINT_SHOP && u.getStatus()==UserStatus.ACTIVE)
                .orElseThrow(()->new ConflictException("Select an active print shop"));
        String id=UUID.randomUUID().toString();
        byte[] bytes=new byte[32];new SecureRandom().nextBytes(bytes);
        String secret=Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        db.update("INSERT INTO sp_print_devices (id,shop_id,printer,secret_hash) VALUES(?,?,?,?)",id,shop,printer,digest(secret));
        return new Enrollment(id,secret);
    }
    public void revoke(UUID id) {
        db.update("UPDATE sp_print_devices SET revoked=true WHERE id=?",id.toString());
    }
    private Identity authenticate(String secret) {
        return db.query("SELECT d.id,d.shop_id,d.printer FROM sp_print_devices d JOIN sp_users u ON d.shop_id=u.id WHERE d.secret_hash=? AND u.status='ACTIVE' AND d.revoked=false",
                (r,n)->new Identity(r.getString(1),r.getLong(2),r.getString(3)),digest(secret)).stream().filter(d -> approvedPrinter(d.printer())).findFirst()
                .orElseThrow(()->new UnauthorizedException("Invalid device"));
    }
    public List<Device> devices(long shop) {
        return db.query("SELECT id,printer FROM sp_print_devices WHERE revoked=false AND shop_id=?", (r,n)->new Device(r.getString(1),r.getString(2)),shop);
    }
    @Transactional
    public Job queue(long shop,UUID request,UUID device) {
        var allowed=db.queryForList("SELECT r.status FROM sp_action_requests r JOIN sp_print_devices d ON d.shop_id=r.requested_by WHERE r.id=UUID_TO_BIN(?) AND d.id=? AND d.revoked=false AND r.requested_by=? AND r.type='PRINT' FOR UPDATE",String.class,request.toString(),device.toString(),shop);
        if(!allowed.equals(List.of("APPROVED"))) throw new ConflictException("Select an approved request and registered printer");
        db.update("DELETE FROM sp_device_jobs WHERE request_id=UUID_TO_BIN(?) AND state='QUEUED' AND expires_at<=CURRENT_TIMESTAMP",request.toString());
        String id=UUID.randomUUID().toString();
        if(db.update("INSERT IGNORE INTO sp_device_jobs VALUES(?,UUID_TO_BIN(?),?,'QUEUED',CURRENT_TIMESTAMP + INTERVAL 2 MINUTE,CURRENT_TIMESTAMP)",id,request.toString(),device.toString())!=1)
            throw new ConflictException("A delivery is already scheduled");
        return new Job(id,"QUEUED");
    }
    @Transactional
    public Payload claim(String secret) {
        Identity d=authenticate(secret);
        var pending=db.query("SELECT id,BIN_TO_UUID(request_id) FROM sp_device_jobs WHERE device_id=? AND state='QUEUED' AND expires_at>CURRENT_TIMESTAMP ORDER BY expires_at LIMIT 1 FOR UPDATE SKIP LOCKED",
                (r,n)->new String[]{r.getString(1),r.getString(2)},d.id());
        if(pending.isEmpty()) return null;
        String[] job=pending.get(0);
        db.update("UPDATE sp_device_jobs SET state='CLAIMED',updated_at=CURRENT_TIMESTAMP WHERE id=?",job[0]);
        var release=access.release(d.shop(),UUID.fromString(job[1]));
        return new Payload(job[0],d.printer(),release);
    }
    public List<Job> recent(long shop) {
        return db.query("SELECT j.id,CASE WHEN j.state='QUEUED' AND j.expires_at<=CURRENT_TIMESTAMP THEN 'EXPIRED' WHEN j.state='CLAIMED' AND j.updated_at<CURRENT_TIMESTAMP - INTERVAL 5 MINUTE THEN 'OUTCOME_UNKNOWN' ELSE j.state END FROM sp_device_jobs j JOIN sp_print_devices d ON d.id=j.device_id WHERE d.shop_id=? ORDER BY j.updated_at DESC LIMIT 20",
                (r,n)->new Job(r.getString(1),r.getString(2)),shop);
    }
    @Transactional
    public void reconcile(long actor,UUID job,boolean reissue,String reason) {
        String state=reissue?"REISSUE_AUTHORIZED":"RESOLVED";
        int changed=db.update("""
                UPDATE sp_device_jobs SET state=?,updated_at=CURRENT_TIMESTAMP
                WHERE id=? AND (state='FAILED' OR
                    (state='CLAIMED' AND updated_at<CURRENT_TIMESTAMP - INTERVAL 5 MINUTE))
                """,state,job.toString());
        if(changed!=1) throw new ConflictException("Only failed or unconfirmed jobs can be reconciled");
        if(reissue) {
            int restored=policies.restoreReservedPrint(job.toString(),clock.instant());
            if(restored!=1) throw new ConflictException("The document or its policy is no longer available");
            db.update("""
                    INSERT INTO sp_action_requests(id,document_id,policy_id,type,requested_by,status,requested_at)
                    SELECT UUID_TO_BIN(UUID()),r.document_id,r.policy_id,'PRINT',r.requested_by,'PENDING',CURRENT_TIMESTAMP
                    FROM sp_action_requests r JOIN sp_device_jobs j ON j.request_id=r.id WHERE j.id=?
                    """,job.toString());
        }
        db.update("""
                INSERT INTO sp_audit_logs(id,actor_id,document_id,action,status,details,timestamp)
                SELECT UUID_TO_BIN(UUID()),?,r.document_id,'PRINT_RECONCILED','SUCCESS',?,CURRENT_TIMESTAMP
                FROM sp_action_requests r JOIN sp_device_jobs j ON j.request_id=r.id WHERE j.id=?
                """,actor,state+" "+job+" "+reason,job.toString());
    }
    public void finish(String secret,UUID job,boolean submitted) {
        Identity d=authenticate(secret);
        String state=submitted?"SPOOLED":"FAILED";
        if(db.update("UPDATE sp_device_jobs SET state=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND device_id=? AND state IN ('CLAIMED',?)",state,job.toString(),d.id(),state)==0) {
            var current=db.queryForList("SELECT state FROM sp_device_jobs WHERE id=? AND device_id=?",String.class,job.toString(),d.id());
            if(!current.equals(List.of(state))) throw new ConflictException("Unknown or closed job");
        }
    }
}

