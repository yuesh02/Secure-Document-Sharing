package com.secureprint.service;

import com.google.zxing.*;
import com.google.zxing.client.j2se.MatrixToImageWriter;
import com.google.zxing.common.BitMatrix;
import com.secureprint.dto.*;
import com.secureprint.entity.*;
import com.secureprint.exception.*;
import com.secureprint.repository.*;
import java.io.ByteArrayOutputStream;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.security.SecureRandom;
import com.secureprint.security.CredentialHasher;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PolicyService {
    private static final Set<PolicyAction> ALL_ACTIONS = Set.of(PolicyAction.PRINT);
    private final AccessPolicyRepository policies;
    private final DocumentRepository documents;
    private final UserRepository users;
    private final AuditService audit;
    private final CryptoService crypto;
    private final Clock clock;
    private final SecureRandom random = new SecureRandom();
    private final int maxPrintCount;
    private final int maxExpiryMinutes;

    public PolicyService(AccessPolicyRepository policies, DocumentRepository documents, UserRepository users,
                         AuditService audit, CryptoService crypto, Clock clock,
                         @Value("${app.policy-max-print-count}") int maxPrintCount,
                         @Value("${app.policy-max-expiry}") java.time.Duration maxExpiry) {
        this.policies = policies; this.documents = documents; this.users = users; this.audit = audit;
        this.crypto = crypto; this.clock = clock;
        this.maxPrintCount = maxPrintCount;
        this.maxExpiryMinutes = Math.toIntExact(maxExpiry.toMinutes());
    }

    @Transactional
    public PolicyResponse create(Long ownerId, UUID documentId, PolicyRequest request) {
        Document document = documents.lockActive(documentId)
                .filter(d -> d.getOwner().getId().equals(ownerId))
                .orElseThrow(() -> notFound("Document not found"));
        validate(request);
        User owner = users.findById(ownerId).orElseThrow(() -> notFound("Owner not found"));
        policies.findFirstByDocumentAndRevokedFalseOrderByCreatedAtDesc(document).ifPresent(old -> {
            old.revoke();
            policies.save(old);
        });
        Instant now = Instant.now(clock);
        String token = generateUniqueToken();
        AccessPolicy policy = new AccessPolicy(UUID.randomUUID(), document, null, request.maxPrintCount(),
                request.maxEditCount(), now.plus(request.expiryMinutes(), ChronoUnit.MINUTES), owner, now, request.allowedActions());
        policy.setShopPreview(request.shopPreview());
        assignCodes(policy, token);
        policies.save(policy);
        audit.record(owner, document, AuditAction.POLICY_CREATED, "Access policy created");
        return toResponse(policy);
    }

    @Transactional(readOnly = true)
    public PolicyResponse get(Long ownerId, UUID documentId) {
        Document document = ownedDocument(ownerId, documentId);
        return policies.findFirstByDocumentAndRevokedFalseOrderByCreatedAtDesc(document)
                .map(this::toResponse)
                .orElseThrow(() -> notFound("Policy not found"));
    }

    @Transactional
    public void revoke(Long ownerId, UUID policyId) {
        AccessPolicy policy = ownedPolicy(ownerId, policyId);
        cancelOutstanding(policyId);
        policy.revoke();
        policies.save(policy);
        audit.record(policy.getDocument().getOwner(), policy.getDocument(), AuditAction.POLICY_REVOKED, "Access policy revoked");
    }

    @Transactional(readOnly = true)
    public AccessPolicy resolveToken(String token) {
        AccessPolicy policy = policies.findByTokenHash(CredentialHasher.hash(token))
                .or(() -> policies.findByManualHash(CredentialHasher.hash(token.replace("-", "").toUpperCase(Locale.ROOT))))
                .orElse(null);
        Instant now = Instant.now(clock);
        return Optional.ofNullable(policy)
                .filter(candidate -> !candidate.isRevoked() && !candidate.getDocument().isDeleted()
                        && now.isBefore(candidate.getExpiryTimestamp()))
                .orElseThrow(() -> notFound("Policy not found"));
    }

    @Transactional(readOnly = true)
    public byte[] qr(Long ownerId, UUID policyId) {
        AccessPolicy policy = ownedPolicy(ownerId, policyId);
        String token = policy.getToken();
        if (token == null && policy.getTokenCiphertext() != null) {
            token = crypto.unprotectCredential(policy.getTokenCiphertext());
        }
        if (policy.isRevoked() || token == null) throw notFound("Policy not found");
        try {
            BitMatrix matrix = new MultiFormatWriter().encode(token, BarcodeFormat.QR_CODE, 300, 300);
            ByteArrayOutputStream output = new ByteArrayOutputStream();
            MatrixToImageWriter.writeToStream(matrix, "PNG", output);
            return output.toByteArray();
        } catch (Exception ex) {
            throw new IllegalStateException("Unable to generate policy QR code", ex);
        }
    }

    private void assignCodes(AccessPolicy policy, String token) {
        policy.setCredentialMaterial(null, CredentialHasher.hash(token), crypto.protectCredential(token));
        String alphabet="23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
        StringBuilder code=new StringBuilder();
        for(int i=0;i<16;i++) code.append(alphabet.charAt(random.nextInt(alphabet.length())));
        String manual=code.toString();
        policy.setManualCredential(CredentialHasher.hash(manual),crypto.protectCredential(manual));
    }

    @org.springframework.beans.factory.annotation.Autowired
    private org.springframework.jdbc.core.JdbcTemplate db;

    public record Revision(int totalCopies, Integer expiryMinutes, boolean shopPreview) {}

    @Transactional
    public PolicyResponse revise(Long owner, UUID id, Revision input) {
        var policy = policies.lockPolicy(id).filter(p -> p.getDocument().getOwner().getId().equals(owner)
                && !p.getDocument().isDeleted()).orElseThrow(() -> notFound("Policy not found"));
        var now = clock.instant();
        if (policy.isRevoked() || !policy.getExpiryTimestamp().isAfter(now)
                || policy.getCurrentPrintCount() >= policy.getMaxPrintCount())
            throw new ConflictException("Access has ended");
        if (input.totalCopies() <= policy.getCurrentPrintCount() || input.totalCopies() > maxPrintCount
                || input.expiryMinutes()!=null && (input.expiryMinutes()<1 || input.expiryMinutes()>maxExpiryMinutes))
            throw new ConflictException("Choose a valid expiry and a total above the copies already released");
        cancelOutstanding(id);
        policy.reviseLimits(input.totalCopies(), input.expiryMinutes()==null ? policy.getExpiryTimestamp()
                : now.plus(input.expiryMinutes(), ChronoUnit.MINUTES));
        policy.setShopPreview(input.shopPreview());
        assignCodes(policy, generateUniqueToken());
        audit.record(policy.getDocument().getOwner(),policy.getDocument(),AuditAction.POLICY_CREATED,
                "Access revised, codes replaced and outstanding authorizations cancelled");
        return toResponse(policy);
    }

    private void cancelOutstanding(UUID id) {
        db.update("DELETE FROM sp_exact_print_grants WHERE policy_id=UUID_TO_BIN(?)", id.toString());
        db.update("""
                UPDATE sp_action_requests SET status='REJECTED',decision_note='Owner changed access',decided_at=UTC_TIMESTAMP(6)
                WHERE policy_id=UUID_TO_BIN(?) AND status IN ('PENDING','APPROVED')
                """,id.toString());
        db.update("""
                UPDATE sp_device_jobs j JOIN sp_action_requests r ON r.id=j.request_id
                SET j.expires_at=CURRENT_TIMESTAMP WHERE r.policy_id=UUID_TO_BIN(?) AND j.state='QUEUED'
                """,id.toString());
    }

    public record Limits(int copies,int minutes) {}
    public Limits limits() { return new Limits(maxPrintCount,maxExpiryMinutes); }

    public String generateAccessToken() {
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private String generateUniqueToken() {
        String token;
        do {
            token = generateAccessToken();
        } while (policies.findByTokenHash(CredentialHasher.hash(token)).isPresent());
        return token;
    }

    private void validate(PolicyRequest request) {
        if (request.allowedActions() == null || request.allowedActions().isEmpty()
                || !ALL_ACTIONS.containsAll(request.allowedActions())) {
            throw new PolicyViolationException(ErrorCode.VALIDATION_ERROR, "Only print policies are supported");
        }
        if (request.allowedActions().contains(PolicyAction.PRINT) &&
                (request.allowedActions().contains(PolicyAction.VIEW) || request.allowedActions().contains(PolicyAction.DOWNLOAD))) {
            throw new PolicyViolationException(ErrorCode.VALIDATION_ERROR, "Restricted print cannot include browser view or download");
        }
        if (request.allowedActions().contains(PolicyAction.PRINT)
                && (request.maxPrintCount() == null || request.maxPrintCount() < 1
                || request.maxPrintCount() > maxPrintCount)) {
            throw new PolicyViolationException(ErrorCode.VALIDATION_ERROR, "A valid maxPrintCount is required for PRINT");
        }
        if (!request.allowedActions().contains(PolicyAction.PRINT) && request.maxPrintCount() != null) {
            throw new PolicyViolationException(ErrorCode.VALIDATION_ERROR, "maxPrintCount requires PRINT");
        }
        if (request.expiryMinutes() == null || request.expiryMinutes() < 1 || request.expiryMinutes() > maxExpiryMinutes) {
            throw new PolicyViolationException(ErrorCode.VALIDATION_ERROR, "Expiry is outside the configured range");
        }
        if (!request.allowedActions().contains(PolicyAction.EDIT) && request.maxEditCount() != null) {
            throw new PolicyViolationException(ErrorCode.VALIDATION_ERROR, "maxEditCount requires EDIT");
        }
        if (request.maxEditCount() != null && request.maxEditCount() < 1) {
            throw new PolicyViolationException(ErrorCode.VALIDATION_ERROR, "maxEditCount must be positive");
        }
    }

    private Document ownedDocument(Long ownerId, UUID documentId) {
        return documents.findByIdAndOwnerIdAndDeletedFalse(documentId, ownerId)
                .orElseThrow(() -> notFound("Document not found"));
    }

    @Transactional
    public void changePreview(Long owner,UUID id, boolean enabled){
        AccessPolicy policy=ownedPolicy(owner,id);
        policy.setShopPreview(enabled);
        audit.record(policy.getDocument().getOwner(),policy.getDocument(),AuditAction.PREVIEW_CHANGED,
                enabled?"Shop preview enabled":"Shop preview disabled");
    }

    private AccessPolicy ownedPolicy(Long ownerId, UUID policyId) {
        AccessPolicy policy = policies.findById(policyId).orElseThrow(() -> notFound("Policy not found"));
        if (!policy.getDocument().getOwner().getId().equals(ownerId) || policy.getDocument().isDeleted()) {
            throw notFound("Policy not found");
        }
        return policy;
    }

    private PolicyViolationException notFound(String message) {
        return new PolicyViolationException(ErrorCode.NOT_FOUND, message);
    }

    private PolicyResponse toResponse(AccessPolicy policy) {
        String token = policy.getToken();
        if (token == null && policy.getTokenCiphertext() != null) {
            token = crypto.unprotectCredential(policy.getTokenCiphertext());
        }
        return new PolicyResponse(policy.getId(), policy.getActions(), token, policy.getMaxPrintCount(),
                policy.getCurrentPrintCount(), policy.getMaxEditCount(), policy.getCurrentEditCount(),
                policy.getExpiryTimestamp(), policy.isRevoked(), policy.getManualCiphertext()==null ? null : crypto.unprotectCredential(policy.getManualCiphertext()),policy.isShopPreview());
    }
}
