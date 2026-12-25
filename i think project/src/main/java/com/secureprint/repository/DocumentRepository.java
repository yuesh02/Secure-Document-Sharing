package com.secureprint.repository;
import com.secureprint.entity.Document;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;
import org.springframework.data.domain.*;
public interface DocumentRepository extends JpaRepository<Document, UUID> {
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select d from Document d where d.id=:id and d.deleted=false")
    java.util.Optional<Document> lockActive(UUID id);

    Page<Document> findByOwnerIdAndDeletedFalse(Long ownerId, Pageable pageable);
    java.util.Optional<Document> findByIdAndOwnerIdAndDeletedFalse(UUID id, Long ownerId);
    java.util.Optional<Document> findByIdAndOwnerId(UUID id, Long ownerId);
    Page<Document> findAllBy(Pageable pageable);
    @org.springframework.data.jpa.repository.Query("select coalesce(sum(d.sizeBytes),0) from Document d where d.owner.id=:id and d.deleted=false")
    long uploadedBytes(@org.springframework.data.repository.query.Param("id") Long id);
    long countByDeletedFalse();
    long countByDeletedTrue();
    @org.springframework.data.jpa.repository.Query("select count(d) from Document d where d.owner.id = :ownerId and d.deleted = false")
    long countActiveByOwner(Long ownerId);
    @org.springframework.data.jpa.repository.Query("select count(d) from Document d join AccessPolicy p on p.document=d where d.owner.id=:ownerId and d.deleted=false and p.revoked=false and p.expiryTimestamp > :now and p.expiryTimestamp <= :within")
    long countExpiringByOwner(Long ownerId, java.time.Instant now, java.time.Instant within);
    @org.springframework.data.jpa.repository.Query("""
        select d from Document d where d.deleted=false and (
          exists (select p.id from AccessPolicy p where p.document=d and p.revoked=false
            and (p.expiryTimestamp<=:now or p.currentPrintCount>=p.maxPrintCount))
          or (d.temporaryPrint=true
            and not exists (select p.id from AccessPolicy p where p.document=d and p.revoked=false)
            and (d.uploadedAt<=:abandonedBefore or exists (select p.id from AccessPolicy p where p.document=d))))
        """)
    java.util.List<Document> findDocumentsForCleanup(java.time.Instant now, java.time.Instant abandonedBefore);
}
