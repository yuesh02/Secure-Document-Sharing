package com.secureprint.service;

import com.secureprint.dto.*;
import com.secureprint.entity.*;
import com.secureprint.exception.*;
import com.secureprint.repository.*;
import java.util.*;
import java.util.stream.Collectors;
import javax.crypto.SecretKey;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class VersionService {
    private final DocumentRepository documents;
    private final DocumentVersionRepository versions;
    private final DocumentKeyRepository keys;
    private final CryptoService crypto;
    private final FileStorageService storage;
    private final AuditService audit;

    public VersionService(DocumentRepository documents, DocumentVersionRepository versions,
                          DocumentKeyRepository keys, CryptoService crypto,
                          FileStorageService storage, AuditService audit) {
        this.documents = documents;
        this.versions = versions;
        this.keys = keys;
        this.crypto = crypto;
        this.storage = storage;
        this.audit = audit;
    }

    @Transactional(readOnly=true)
    public List<VersionResponse> versions(Long ownerId, UUID documentId) {
        Document document = ownedDocument(ownerId, documentId);
        return versions.findAllByDocument(document).stream()
                .sorted(Comparator.comparing(DocumentVersion::getVersionNumber))
                .map(v -> new VersionResponse(v.getId(), v.getVersionNumber(), v.getStatus(), v.getChangeNote(), v.getCreatedAt()))
                .collect(Collectors.toList());
    }

    @Transactional
    public byte[] content(Long ownerId, UUID documentId, UUID versionId) {
        Document document = ownedDocument(ownerId, documentId);
        DocumentVersion version = versions.findById(versionId)
                .filter(v -> v.getDocument().getId().equals(document.getId()))
                .orElseThrow(() -> notFound("Version not found"));
        byte[] encrypted = storage.read(version.getEncryptedPath());
        try {
            var documentKey = keys.findById(document.getId()).orElseThrow(() -> notFound("Document key not found"));
            SecretKey key = crypto.unwrapKey(documentKey.getWrappedKey(), documentKey.getKeyVersion());
            byte[] plaintext = crypto.decrypt(encrypted, key);
            try {
                audit.record(document.getOwner(), document, AuditAction.VERSION_VIEWED, "Version viewed");
                byte[] preview = PrintableDocument.preview(plaintext);
                if (preview != plaintext) Arrays.fill(plaintext, (byte) 0);
                return preview;
            } catch (java.io.IOException ex) {
                Arrays.fill(plaintext, (byte) 0);
                throw new IllegalStateException("Cannot render document version", ex);
            } catch (RuntimeException ex) {
                Arrays.fill(plaintext, (byte) 0);
                throw ex;
            }
        } finally {
            Arrays.fill(encrypted, (byte) 0);
        }
    }

    private Document ownedDocument(Long ownerId, UUID id) {
        return documents.findByIdAndOwnerIdAndDeletedFalse(id, ownerId).orElseThrow(() -> notFound("Document not found"));
    }
    private PolicyViolationException notFound(String message) {
        return new PolicyViolationException(ErrorCode.NOT_FOUND, message);
    }
}
