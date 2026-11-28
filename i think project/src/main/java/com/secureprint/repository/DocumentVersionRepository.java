package com.secureprint.repository;
import com.secureprint.entity.DocumentVersion;
import com.secureprint.entity.Document;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;
public interface DocumentVersionRepository extends JpaRepository<DocumentVersion, UUID> {
    java.util.List<DocumentVersion> findAllByDocument(Document document);
    @org.springframework.data.jpa.repository.Modifying
    @org.springframework.data.jpa.repository.Query(value="INSERT IGNORE INTO sp_blob_deletions(path) VALUES (:path)",nativeQuery=true)
    void enqueueDeletion(@org.springframework.data.repository.query.Param("path") String path);
    @org.springframework.data.jpa.repository.Query(value="SELECT COUNT(*) FROM sp_device_jobs j JOIN sp_action_requests r ON r.id=j.request_id WHERE r.document_id=:id AND j.state IN ('CLAIMED','FAILED') AND j.updated_at>CURRENT_TIMESTAMP - INTERVAL 24 HOUR",nativeQuery=true)
    long unresolvedDeliveries(@org.springframework.data.repository.query.Param("id") UUID id);
    void deleteAllByDocument(Document document);
    java.util.Optional<DocumentVersion> findByDocumentAndStatus(Document document, com.secureprint.entity.VersionStatus status);
    java.util.Optional<DocumentVersion> findTopByDocumentOrderByVersionNumberDesc(Document document);
}
