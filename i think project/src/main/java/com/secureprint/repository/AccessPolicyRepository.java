package com.secureprint.repository;
import com.secureprint.entity.AccessPolicy;
import com.secureprint.entity.Document;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;
public interface AccessPolicyRepository extends JpaRepository<AccessPolicy, UUID> {
    boolean existsByDocument(Document document);

    // A grant is consumed when the exact request is created. Manual approval
    // also binds a shop, but a pending request never confers preview rights.
    @org.springframework.data.jpa.repository.Query(value = """
        SELECT COUNT(*) FROM sp_print_devices d
        WHERE d.shop_id=:shop AND d.revoked=false AND (
            EXISTS (SELECT 1 FROM sp_exact_print_grants g
                    WHERE g.policy_id=:policy AND g.device_id=d.id)
            OR (NOT EXISTS (SELECT 1 FROM sp_exact_print_grants g WHERE g.policy_id=:policy)
                AND EXISTS (SELECT 1 FROM sp_action_requests r
                    WHERE r.policy_id=:policy AND r.requested_by=:shop AND r.type='PRINT'
                    AND r.status='APPROVED' AND r.authorized_device=d.id)))
        """, nativeQuery=true)
    long previewAuthorizations(UUID policy, Long shop);

    java.util.Optional<AccessPolicy> findByManualHash(byte[] hash);
    void deleteAllByDocument(Document document);
    java.util.Optional<AccessPolicy> findFirstByDocumentAndRevokedFalseOrderByCreatedAtDesc(Document document);
    java.util.Optional<AccessPolicy> findByTokenHash(byte[] tokenHash);
    @org.springframework.data.jpa.repository.Modifying
    @org.springframework.data.jpa.repository.Query("update AccessPolicy p set p.revoked = true, p.token = null where p.document = :document")
    void revokeAllByDocument(@org.springframework.data.repository.query.Param("document") Document document);
    @org.springframework.data.jpa.repository.Modifying
    @org.springframework.data.jpa.repository.Query(value = "UPDATE sp_access_policies SET token = NULL, manual_hash = CASE WHEN current_print_count + :copies >= max_print_count THEN NULL ELSE manual_hash END, manual_ciphertext = CASE WHEN current_print_count + :copies >= max_print_count THEN NULL ELSE manual_ciphertext END, token_hash = CASE WHEN current_print_count + :copies >= max_print_count THEN NULL ELSE token_hash END, token_ciphertext = CASE WHEN current_print_count + :copies >= max_print_count THEN NULL ELSE token_ciphertext END, current_print_count = current_print_count + :copies WHERE id = :id AND revoked = false AND :copies BETWEEN 1 AND 999 AND :copies <= max_print_count - current_print_count AND expiry_timestamp > :now", nativeQuery = true)
    int consumePrint(@org.springframework.data.repository.query.Param("copies") int copies, @org.springframework.data.repository.query.Param("id") UUID id,
                     @org.springframework.data.repository.query.Param("now") java.time.Instant now);
    @org.springframework.data.jpa.repository.Modifying
    @org.springframework.data.jpa.repository.Query(value = "UPDATE sp_access_policies SET current_edit_count = current_edit_count + 1 WHERE id = :id AND revoked = false AND current_edit_count < max_edit_count AND expiry_timestamp > :now", nativeQuery = true)
    int consumeEdit(@org.springframework.data.repository.query.Param("id") UUID id,
                    @org.springframework.data.repository.query.Param("now") java.time.Instant now);
    @org.springframework.data.jpa.repository.Query("select count(p) from AccessPolicy p where p.revoked=false and p.expiryTimestamp > :now and p.expiryTimestamp <= :within and p.document.deleted=false")
    long countExpiring(java.time.Instant now, java.time.Instant within);
}
