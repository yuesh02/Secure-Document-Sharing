package com.secureprint.service;

import com.secureprint.entity.*;
import com.secureprint.repository.*;
import java.time.Clock;
import java.time.Instant;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CleanupService {
    private static final Logger log = LoggerFactory.getLogger(CleanupService.class);
    private final DocumentRepository documents;
    private final AccessPolicyRepository policies;
    private final DocumentVersionRepository versions;
    private final DocumentKeyRepository keys;
    private final ActionRequestRepository requests;
    private final FileStorageService storage;
    private final AuditService audit;
    private final Clock clock;

    public CleanupService(DocumentRepository documents, AccessPolicyRepository policies,
                          DocumentVersionRepository versions, DocumentKeyRepository keys,
                          ActionRequestRepository requests, FileStorageService storage,
                          AuditService audit, Clock clock) {
        this.documents=documents; this.policies=policies; this.versions=versions; this.keys=keys;
        this.requests=requests; this.storage=storage; this.audit=audit; this.clock=clock;
    }

    public static final java.time.Duration ABANDONED_AFTER = java.time.Duration.ofHours(24);

    @Transactional
    public void cleanupCandidate(java.util.UUID id) {
        // Re-read after acquiring the same lock used when starting a policy.
        documents.lockActive(id).ifPresent(this::cleanup);
    }

    void cleanup(Document document) {
        if (document.isDeleted()) return;
        AccessPolicy policy = policies.findFirstByDocumentAndRevokedFalseOrderByCreatedAtDesc(document).orElse(null);
        if (policy == null) {
            if (!document.isTemporaryPrint()) return;
            if (document.getUploadedAt().isAfter(clock.instant().minus(ABANDONED_AFTER))
                    && !policies.existsByDocument(document)) return;
        } else if (!isExpiredOrExhausted(policy, clock.instant())) return;
        if (!document.isTemporaryPrint()) {
            policy.revoke();
            policies.save(policy);
            requests.rejectPendingForDocument(document.getId(), "Print access ended", Instant.now(clock));
            audit.recordSystem(document, AuditAction.POLICY_REVOKED, "Print access ended; existing document retained");
            return;
        }
        if (versions.unresolvedDeliveries(document.getId()) > 0) return;
        for (DocumentVersion version : versions.findAllByDocument(document)) {
            versions.enqueueDeletion(version.getEncryptedPath());
        }
        requests.rejectPendingForDocument(document.getId(), "Automatically rejected because document access ended", Instant.now(clock));
        if (policy != null) {
            policy.revoke();
            policies.save(policy);
        }
        keys.deleteById(document.getId());
        document.markDeleted(Instant.now(clock));
        documents.save(document);
        audit.recordSystem(document, AuditAction.AUTO_DELETED, "Temporary document removed after access ended or the upload was abandoned");
    }

    public boolean isExpiredOrExhausted(AccessPolicy policy, Instant now) {
        return !now.isBefore(policy.getExpiryTimestamp())
                || (policy.getMaxPrintCount() != null && policy.getCurrentPrintCount() >= policy.getMaxPrintCount());
    }

    public void logFailure(Document document, RuntimeException failure) {
        log.error("Automatic cleanup failed for document {}; it will be retried", document.getId(), failure);
    }
}
