package com.secureprint.service;

import com.secureprint.dto.ReleasedDocument;
import com.secureprint.agent.PrinterProfile;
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
    public record Device(String id,String printer,boolean online,PrinterProfile profile) {}
    public record Enrollment(String id,String code) {}
    public record Credential(String id,String secret) {}
    @org.springframework.beans.factory.annotation.Autowired private org.springframework.core.env.Environment environment;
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
        if(!environment.matchesProfiles("local") && printer.toLowerCase(Locale.ROOT).matches(".*(print to pdf|xps document|onenote|fax).*")) return false;
        return Arrays.stream(approvedPrinters.split(";")).map(String::trim).anyMatch(printer::equals);
    }
    public Enrollment register(long shop,String printer) {
        if (!approvedPrinter(printer)) throw new ConflictException("Printer is outside the configured workstation allow-list");
        users.findById(shop).filter(u->u.getRole()==Role.PRINT_SHOP && u.getStatus()==UserStatus.ACTIVE)
                .orElseThrow(()->new ConflictException("Select an active print shop"));
        String id=UUID.randomUUID().toString();
        var random=new SecureRandom();
        String code=HexFormat.of().withUpperCase().formatHex(random.generateSeed(8));
        db.update("""
            INSERT INTO sp_print_devices (id,shop_id,printer,secret_hash,pairing_hash,pairing_deadline)
            VALUES(?,?,?,?,?,NOW(6)+INTERVAL 5 MINUTE)
            """,id,shop,printer,random.generateSeed(32),digest(code));
        return new Enrollment(id,code);
    }

    @Transactional
    public Credential pair(String code,String printer) {
        if(!approvedPrinter(printer)) throw new UnauthorizedException("Invalid pairing");
        byte[] hash=digest(code.toUpperCase(Locale.ROOT));
        var ids=db.queryForList("""
            SELECT d.id FROM sp_print_devices d JOIN sp_users u ON u.id=d.shop_id
            WHERE d.pairing_hash=? AND d.pairing_deadline>NOW(6) AND NOT d.revoked
            AND BINARY d.printer=BINARY ? AND u.status='ACTIVE' AND u.role='PRINT_SHOP' FOR UPDATE
            """,String.class,hash,printer);
        if(ids.size()!=1) throw new UnauthorizedException("Invalid pairing");
        String secret=Base64.getUrlEncoder().withoutPadding().encodeToString(new SecureRandom().generateSeed(32));
        db.update("UPDATE sp_print_devices SET secret_hash=?,pairing_hash=NULL,pairing_deadline=NULL WHERE id=?",digest(secret),ids.get(0));
        return new Credential(ids.get(0),secret);
    }

    @Transactional
    public void status(String secret,String printer,PrinterProfile profile) {
        Identity device=authenticate(secret);
        if(!device.printer().equals(printer)) throw new UnauthorizedException("Wrong queue");
        db.update("UPDATE sp_print_devices SET last_seen=NOW(6),printer_ready=?,features=?,copy_limit=? WHERE id=?",
                profile.ready(),profile.encoded(),profile.maxCopies(),device.id());
    }

    public void requireSupport(String device,int copies,String settings) {
        var available=db.query("""
            SELECT printer_ready,copy_limit,features FROM sp_print_devices
            WHERE id=? AND NOT revoked AND pairing_hash IS NULL AND last_seen>NOW()-INTERVAL 1 MINUTE
            """,(r,n)->PrinterProfile.from(r.getBoolean(1),r.getInt(2),r.getString(3)),device);
        if(available.isEmpty() || !available.get(0).accepts(copies,settings))
            throw new ConflictException("Printer unavailable or settings unsupported. Check the workstation.");
    }
    @org.springframework.scheduling.annotation.Scheduled(fixedDelay=60000)
    public void expirePairings() {
        db.update("UPDATE sp_print_devices SET revoked=true,pairing_hash=NULL,pairing_deadline=NULL WHERE pairing_deadline<=NOW(6)");
    }
    public void revoke(UUID id) {
        db.update("UPDATE sp_print_devices SET revoked=true,printer_ready=false,pairing_hash=NULL,pairing_deadline=NULL WHERE id=?",id.toString());
    }
    private Identity authenticate(String secret) {
        return db.query("SELECT d.id,d.shop_id,d.printer FROM sp_print_devices d JOIN sp_users u ON d.shop_id=u.id WHERE d.secret_hash=? AND d.pairing_hash IS NULL AND u.status='ACTIVE' AND d.revoked=false FOR UPDATE",
                (r,n)->new Identity(r.getString(1),r.getLong(2),r.getString(3)),digest(secret)).stream().filter(d -> approvedPrinter(d.printer())).findFirst()
                .orElseThrow(()->new UnauthorizedException("Invalid device"));
    }
    public List<Device> devices(long shop) {
        return db.query("SELECT id,printer,printer_ready AND last_seen > NOW()-INTERVAL 1 MINUTE,copy_limit,features FROM sp_print_devices WHERE revoked=false AND pairing_hash IS NULL AND shop_id=?", (r,n)->new Device(r.getString(1),r.getString(2),r.getBoolean(3),PrinterProfile.from(r.getBoolean(3),r.getInt(4),r.getString(5))),shop);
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
        var options=db.queryForMap("SELECT copies,settings FROM sp_action_requests WHERE id=UUID_TO_BIN(?)",request.toString());
        requireSupport(device.toString(),((Number)options.get("copies")).intValue(),(String)options.get("settings"));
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

        var pending=db.query("SELECT j.id,BIN_TO_UUID(j.request_id),r.copies,r.settings FROM sp_device_jobs j JOIN sp_action_requests r ON r.id=j.request_id JOIN sp_access_policies p ON p.id=r.policy_id WHERE p.revoked=false AND p.expiry_timestamp>UTC_TIMESTAMP(6) AND r.copies<=p.max_print_count-p.current_print_count AND r.status='APPROVED' AND r.authorized_device=j.device_id AND j.device_id=? AND j.state='QUEUED' AND expires_at>CURRENT_TIMESTAMP ORDER BY expires_at LIMIT 1 FOR UPDATE SKIP LOCKED",
                (r,n)->new String[]{r.getString(1),r.getString(2),r.getString(3),r.getString(4)},d.id());
        if(pending.isEmpty()) return null;
        String[] job=pending.get(0);
        requireSupport(d.id(),Integer.parseInt(job[2]),job[3]);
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

