package com.secureprint.repository;
import com.secureprint.entity.ActionRequest;
import com.secureprint.entity.Document;
import com.secureprint.entity.AccessPolicy;
import com.secureprint.entity.User;
import com.secureprint.entity.RequestType;
import com.secureprint.entity.RequestStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;
public interface ActionRequestRepository extends JpaRepository<ActionRequest, UUID> {
    @org.springframework.data.jpa.repository.Query(value="SELECT * FROM sp_action_requests WHERE id=:id FOR UPDATE",nativeQuery=true)
    java.util.Optional<ActionRequest> lockDecision(UUID id);

    @org.springframework.data.jpa.repository.Query(value="SELECT copies FROM sp_exact_print_grants WHERE policy_id=:policy", nativeQuery=true)
    java.util.Optional<Integer> ownerCopies(UUID policy);

    @org.springframework.data.jpa.repository.Query(value="SELECT printer FROM sp_print_devices WHERE id=:device AND shop_id=:shop AND revoked=false",nativeQuery=true)
    java.util.Optional<String> registeredPrinter(@org.springframework.data.repository.query.Param("device") String device,
                                              @org.springframework.data.repository.query.Param("shop") Long shop);

    @org.springframework.data.jpa.repository.Modifying
    @org.springframework.data.jpa.repository.Query(value="""
            DELETE FROM sp_exact_print_grants WHERE policy_id=:policy AND device_id=:device
            AND version_id=:version AND content_digest=:digest AND copies=:copies AND settings=:settings
            """,nativeQuery=true)
    int redeemGrant(UUID policy, String device, UUID version, byte[] digest, int copies,String settings);

    void deleteAllByDocument(Document document);
    boolean existsByPolicyAndRequestedByAndTypeAndStatus(AccessPolicy policy, User requestedBy, RequestType type, RequestStatus status);
    @org.springframework.data.jpa.repository.EntityGraph(attributePaths = {"policy", "document"})
    org.springframework.data.domain.Page<ActionRequest> findByRequestedById(Long userId, org.springframework.data.domain.Pageable pageable);
    @org.springframework.data.jpa.repository.EntityGraph(attributePaths = {"policy", "document"})
    @org.springframework.data.jpa.repository.Query("""
            select r from ActionRequest r
            where r.requestedBy.id = :shopId and r.status = APPROVED and r.type = PRINT
              and r.document.deleted = false and r.policy.revoked = false
              and r.policy.expiryTimestamp > :now
              and r.copies <= r.policy.maxPrintCount - r.policy.currentPrintCount
            """)
    org.springframework.data.domain.Page<ActionRequest> findReadyToPrint(Long shopId, java.time.Instant now,
            org.springframework.data.domain.Pageable pageable);
    org.springframework.data.domain.Page<ActionRequest> findByRequestedByIdAndStatus(Long userId, RequestStatus status, org.springframework.data.domain.Pageable pageable);
    org.springframework.data.domain.Page<ActionRequest> findByDocumentOwnerIdAndStatusNot(Long ownerId, RequestStatus status, org.springframework.data.domain.Pageable pageable);
    long countByDocumentOwnerIdAndStatus(Long ownerId, RequestStatus status);
    long countByStatus(RequestStatus status);
    org.springframework.data.domain.Page<ActionRequest> findByDocumentOwnerIdAndStatus(Long ownerId, RequestStatus status, org.springframework.data.domain.Pageable pageable);
    @org.springframework.data.jpa.repository.Modifying
    @org.springframework.data.jpa.repository.Query(value = "UPDATE sp_action_requests SET status = 'RELEASED', transaction_id = :transactionId, released_at = :releasedAt WHERE id = :id AND type = 'PRINT' AND status = 'APPROVED' AND NOT EXISTS (SELECT 1 FROM sp_device_jobs j WHERE j.request_id = sp_action_requests.id AND j.state = 'QUEUED' AND j.expires_at > CURRENT_TIMESTAMP)", nativeQuery = true)
    int claimApproved(@org.springframework.data.repository.query.Param("id") UUID id,
                      @org.springframework.data.repository.query.Param("transactionId") UUID transactionId,
                      @org.springframework.data.repository.query.Param("releasedAt") java.time.Instant releasedAt);
    @org.springframework.data.jpa.repository.Modifying
    @org.springframework.data.jpa.repository.Query(value = "UPDATE sp_action_requests SET status = :status, decision_note = :note, decided_at = :decidedAt WHERE id = :id AND status = 'PENDING'", nativeQuery = true)
    int decide(@org.springframework.data.repository.query.Param("id") UUID id,
               @org.springframework.data.repository.query.Param("status") String status,
               @org.springframework.data.repository.query.Param("note") String note,
               @org.springframework.data.repository.query.Param("decidedAt") java.time.Instant decidedAt);
    @org.springframework.data.jpa.repository.Modifying
    @org.springframework.data.jpa.repository.Query(value = "UPDATE sp_action_requests SET status = 'REJECTED', decision_note = :note, decided_at = :decidedAt WHERE document_id = :documentId AND status = 'PENDING'", nativeQuery = true)
    int rejectPendingForDocument(@org.springframework.data.repository.query.Param("documentId") UUID documentId,
                                 @org.springframework.data.repository.query.Param("note") String note,
                                 @org.springframework.data.repository.query.Param("decidedAt") java.time.Instant decidedAt);
    boolean existsByDocumentAndTypeAndStatus(Document document, RequestType type, RequestStatus status);
}


