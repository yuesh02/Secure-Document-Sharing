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
    public record Device(String id,String printer,boolean online) {}
    public record Enrollment(String id,String secret) {}
    public enum JobState { QUEUED, CLAIMED, SPOOLED, OUTCOME_UNKNOWN, FAILED, EXPIRED, REISSUE_REQUESTED, RESOLVED }
    public record Job(String id,JobState state) {
        Job(String id,String state) { this(id,JobState.valueOf(state)); }
    }
    public record Payload(String id,String printer,ReleasedDocument pdf) {}
    private record Identity(String id,long shop,String printer) {}
    private final JdbcTemplate db;
    private final AccessService access;
    private final UserRepository users;
    public DeviceJobs(JdbcTemplate db, AccessService access, UserRepository users) {
        this.db=db; this.access=access; this.users=users;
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
        return db.query("SELECT d.id,d.shop_id,d.printer FROM sp_print_devices d JOIN sp_users u ON d.shop_id=u.id WHERE d.secret_hash=? AND u.status='ACTIVE' AND d.revoked=false FOR UPDATE",
                (r,n)->new Identity(r.getString(1),r.getLong(2),r.getString(3)),digest(secret)).stream().filter(d -> approvedPrinter(d.printer())).findFirst()
                .orElseThrow(()->new UnauthorizedException("Invalid device"));
    }
    public List<Device> devices(long shop) {
        return db.query("SELECT id,printer,last_seen > NOW()-INTERVAL 1 MINUTE FROM sp_print_devices WHERE revoked=false AND shop_id=?", (r,n)->new Device(r.getString(1),r.getString(2),r.getBoolean(3)),shop);
    }
    @Transactional
    public Job queue(long shop,UUID request,UUID device) {
        var allowed=db.queryForList("SELECT r.status FROM sp_action_requests r JOIN sp_print_devices d ON d.shop_id=r.requested_by WHERE r.id=UUID_TO_BIN(?) AND d.id=? AND d.id=r.authorized_device AND d.printer=r.authorized_printer AND d.revoked=false AND r.requested_by=? AND r.type='PRINT' FOR UPDATE",String.class,request.toString(),device.toString(),shop);
        if (allowed.isEmpty()) throw new ConflictException("Select an approved request and registered printer");
        var existing = db.query("""
                SELECT id, device_id, CASE WHEN state='QUEUED' AND expires_at<=CURRENT_TIMESTAMP
                THEN 'EXPIRED' ELSE state END FROM sp_device_jobs WHERE request_id=UUID_TO_BIN(?) FOR UPDATE
                """, (r,n) -> new String[]{r.getString(1),r.getString(2),r.getString(3)}, request.toString());
        if (!existing.isEmpty()) {
            var job = existing.get(0);
            if (!device.toString().equals(job[1])) throw new ConflictException("Request already assigned to another printer");
            if (!job[2].equals("EXPIRED")) return new Job(job[0], job[2]);
        }
        Integer eligible = db.queryForObject("""
                SELECT COUNT(*) FROM sp_action_requests r
                JOIN sp_access_policies p ON p.id=r.policy_id
                JOIN sp_documents doc ON doc.id=r.document_id
                WHERE r.id=UUID_TO_BIN(?) AND r.status='APPROVED'
                AND p.revoked=false AND doc.deleted=false AND p.expiry_timestamp>UTC_TIMESTAMP(6)
                AND r.copies<=p.max_print_count-p.current_print_count
                """, Integer.class, request.toString());
        if (eligible == null || eligible != 1) throw new ConflictException("Approval expired, revoked or insufficient copies");
        if (!existing.isEmpty()) {
            String id = existing.get(0)[0];
            db.update("UPDATE sp_device_jobs SET expires_at=CURRENT_TIMESTAMP + INTERVAL 2 MINUTE, updated_at=CURRENT_TIMESTAMP WHERE id=? AND state='QUEUED'",id);
            return new Job(id,"QUEUED");
        }
        String id=UUID.randomUUID().toString();
        db.update("INSERT INTO sp_device_jobs(id,request_id,device_id,state,expires_at,updated_at) VALUES(?,UUID_TO_BIN(?),?,'QUEUED',CURRENT_TIMESTAMP + INTERVAL 2 MINUTE,CURRENT_TIMESTAMP)",id,request.toString(),device.toString());
        return new Job(id,"QUEUED");
    }
    @Transactional
    public Payload claim(String secret) {
        Identity d=authenticate(secret);
        db.update("UPDATE sp_print_devices SET last_seen=CURRENT_TIMESTAMP WHERE id=? AND revoked=false",d.id());
        var pending=db.query("SELECT j.id,BIN_TO_UUID(j.request_id) FROM sp_device_jobs j JOIN sp_action_requests r ON r.id=j.request_id JOIN sp_access_policies p ON p.id=r.policy_id WHERE p.revoked=false AND p.expiry_timestamp>UTC_TIMESTAMP(6) AND r.copies<=p.max_print_count-p.current_print_count AND r.status='APPROVED' AND r.authorized_device=j.device_id AND j.device_id=? AND j.state='QUEUED' AND expires_at>CURRENT_TIMESTAMP ORDER BY expires_at LIMIT 1 FOR UPDATE SKIP LOCKED",
                (r,n)->new String[]{r.getString(1),r.getString(2)},d.id());
        if(pending.isEmpty()) return null;
        String[] job=pending.get(0);
        db.update("UPDATE sp_device_jobs SET state='CLAIMED',updated_at=CURRENT_TIMESTAMP WHERE id=?",job[0]);
        var release=access.release(d.shop(),UUID.fromString(job[1]));
        return new Payload(job[0],d.printer(),release);
    }
    public List<Job> recent(long shop,int page,int size) {
        return db.query("SELECT j.id,CASE WHEN j.state='QUEUED' AND j.expires_at<=CURRENT_TIMESTAMP THEN 'EXPIRED' WHEN j.state='CLAIMED' AND j.updated_at<CURRENT_TIMESTAMP - INTERVAL 5 MINUTE THEN 'OUTCOME_UNKNOWN' ELSE j.state END FROM sp_device_jobs j JOIN sp_print_devices d ON d.id=j.device_id WHERE d.shop_id=? ORDER BY j.updated_at DESC,j.id LIMIT ? OFFSET ?",
                (r,n)->new Job(r.getString(1),r.getString(2)),shop,size,(long)size*page);
    }
    public record Review(String id, String shop, String printer, int copies, java.time.Instant updated) {}

    public List<Review> awaitingReview() {
        return db.query("""
                SELECT j.id,u.name,r.authorized_printer,r.copies,j.updated_at
                FROM sp_device_jobs j JOIN sp_action_requests r ON r.id=j.request_id
                JOIN sp_users u ON u.id=r.requested_by
                WHERE j.state IN ('FAILED','OUTCOME_UNKNOWN')
                   OR (j.state='CLAIMED' AND j.updated_at<CURRENT_TIMESTAMP - INTERVAL 5 MINUTE)
                ORDER BY j.updated_at
                """,(r,n)->new Review(r.getString(1),r.getString(2),r.getString(3),r.getInt(4),r.getTimestamp(5).toInstant()));
    }

    @Transactional
    public void reconcile(long actor,UUID job,boolean reissue,String reason) {
        // Review closes the uncertain delivery. Only the owner may grant new copies.
        String state=reissue ? "REISSUE_REQUESTED" : "RESOLVED";
        int changed=db.update("""
                UPDATE sp_device_jobs SET state=?,updated_at=CURRENT_TIMESTAMP
                WHERE id=? AND (state IN ('FAILED','OUTCOME_UNKNOWN') OR
                    (state='CLAIMED' AND updated_at<CURRENT_TIMESTAMP - INTERVAL 5 MINUTE))
                """,state,job.toString());
        if(changed!=1) throw new ConflictException("Only failed or unconfirmed jobs can be reconciled");
        db.update("""
                INSERT INTO sp_audit_logs(id,actor_id,document_id,action,status,details,timestamp)
                SELECT UUID_TO_BIN(UUID()),?,r.document_id,'PRINT_RECONCILED','SUCCESS',?,CURRENT_TIMESTAMP
                FROM sp_action_requests r JOIN sp_device_jobs j ON j.request_id=r.id WHERE j.id=?
                """,actor,state+" "+job+" "+reason,job.toString());
    }
    @Transactional
    public void finish(String secret,UUID job,boolean submitted) {
        Identity d=authenticate(secret);
        String state=submitted?"SPOOLED":"OUTCOME_UNKNOWN";
        if(db.update("UPDATE sp_device_jobs SET state=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND device_id=? AND state='CLAIMED'",state,job.toString(),d.id())==0) {
            var current=db.queryForList("SELECT state FROM sp_device_jobs WHERE id=? AND device_id=?",String.class,job.toString(),d.id());
            if(!current.equals(List.of(state))) throw new ConflictException("Unknown or closed job");
        }
    }
}

