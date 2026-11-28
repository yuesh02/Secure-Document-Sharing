package com.secureprint.repository;
import com.secureprint.entity.AccessPolicy;
import com.secureprint.entity.Document;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;
public interface AccessPolicyRepository extends JpaRepository<AccessPolicy, UUID> {
    @org.springframework.data.jpa.repository.Modifying
    @org.springframework.data.jpa.repository.Query(value="""
            UPDATE sp_access_policies p JOIN sp_action_requests r ON p.id=r.policy_id
            JOIN sp_device_jobs j ON r.id=j.request_id JOIN sp_documents d ON d.id=r.document_id
            SET p.current_print_count=p.current_print_count-1 WHERE j.id=:job AND p.current_print_count>0
            AND p.revoked=false AND d.deleted=false AND p.expiry_timestamp>:now
            """,nativeQuery=true)
    int restoreReservedPrint(@org.springframework.data.repository.query.Param("job") String job,
                             @org.springframework.data.repository.query.Param("now") java.time.Instant now);
    void deleteAllByDocument(Document document);
    java.util.Optional<AccessPolicy> findFirstByDocumentAndRevokedFalseOrderByCreatedAtDesc(Document document);
    java.util.Optional<AccessPolicy> findByToken(String token);
    java.util.Optional<AccessPolicy> findByTokenHash(byte[] tokenHash);
    @org.springframework.data.jpa.repository.Modifying
    @org.springframework.data.jpa.repository.Query("update AccessPolicy p set p.revoked = true, p.token = null where p.document = :document")
    void revokeAllByDocument(@org.springframework.data.repository.query.Param("document") Document document);
    @org.springframework.data.jpa.repository.Modifying
    @org.springframework.data.jpa.repository.Query(value = "UPDATE sp_access_policies SET token = NULL, token_hash = CASE WHEN current_print_count + 1 >= max_print_count THEN NULL ELSE token_hash END, token_ciphertext = CASE WHEN current_print_count + 1 >= max_print_count THEN NULL ELSE token_ciphertext END, current_print_count = current_print_count + 1 WHERE id = :id AND revoked = false AND current_print_count < max_print_count AND expiry_timestamp > :now", nativeQuery = true)
    int consumePrint(@org.springframework.data.repository.query.Param("id") UUID id,
                     @org.springframework.data.repository.query.Param("now") java.time.Instant now);
    @org.springframework.data.jpa.repository.Modifying
    @org.springframework.data.jpa.repository.Query(value = "UPDATE sp_access_policies SET current_edit_count = current_edit_count + 1 WHERE id = :id AND revoked = false AND current_edit_count < max_edit_count AND expiry_timestamp > :now", nativeQuery = true)
    int consumeEdit(@org.springframework.data.repository.query.Param("id") UUID id,
                    @org.springframework.data.repository.query.Param("now") java.time.Instant now);
    @org.springframework.data.jpa.repository.Query("select count(p) from AccessPolicy p where p.revoked=false and p.expiryTimestamp > :now and p.expiryTimestamp <= :within and p.document.deleted=false")
    long countExpiring(java.time.Instant now, java.time.Instant within);
}
