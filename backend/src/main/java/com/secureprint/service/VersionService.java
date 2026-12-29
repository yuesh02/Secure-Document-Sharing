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
    private final BlobStorage storage;
    private final AuditService audit;

    public VersionService(DocumentRepository documents, DocumentVersionRepository versions,
                          DocumentKeyRepository keys, CryptoService crypto,
                          BlobStorage storage, AuditService audit) {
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
        return render(ownerId, documentId, versionId, 0).bytes();
    }

    public record Page(byte[] bytes, int pages) {}

    @Transactional
    public Page page(Long ownerId, UUID documentId, UUID versionId, int number) {
        if (number < 1) throw notFound("Page not found");
        return render(ownerId, documentId, versionId, number);
    }

    private Page render(Long ownerId, UUID documentId, UUID versionId, int number) {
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
                if (number == 0) {
                    byte[] pdf = PrintableDocument.preview(plaintext);
                    if (pdf != plaintext) Arrays.fill(plaintext, (byte) 0);
                    return new Page(pdf, 0);
                }
                Page preview = renderPreview(plaintext, number);
                Arrays.fill(plaintext, (byte) 0);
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

    private Page renderPreview(byte[] plaintext, int number) throws java.io.IOException {
        try (var pdf = PrintableDocument.open(plaintext); var output = new java.io.ByteArrayOutputStream()) {
            if (number > pdf.getNumberOfPages()) throw notFound("Page not found");
            var box = pdf.getPage(number - 1).getCropBox();
            float extent = Math.max(box.getWidth(), box.getHeight());
            if (!Float.isFinite(extent) || extent <= 0) throw new java.io.IOException("Invalid page dimensions");
            var image = new org.apache.pdfbox.rendering.PDFRenderer(pdf).renderImage(number - 1, Math.min(2f, 1800f / extent));
            var graphics = image.createGraphics();
            try {
                graphics.setFont(new java.awt.Font("SansSerif", java.awt.Font.BOLD, 18));
                graphics.setColor(new java.awt.Color(70, 70, 70, 128));
                for (int y = 24; y < image.getHeight(); y += 96) graphics.drawString("PRINTSHARE OWNER PREVIEW", 8, y);
            } finally { graphics.dispose(); }
            if (!javax.imageio.ImageIO.write(image, "png", output)) throw new java.io.IOException("PNG preview encoder unavailable");
            byte[] png = output.toByteArray();
            if (png.length < 8 || png[0] != (byte) 0x89 || png[1] != 0x50 || png[2] != 0x4e || png[3] != 0x47)
                throw new java.io.IOException("Invalid PNG preview output");
            return new Page(png, pdf.getNumberOfPages());
        }
    }

    private Document ownedDocument(Long ownerId, UUID id) {
        return documents.findByIdAndOwnerIdAndDeletedFalse(id, ownerId).orElseThrow(() -> notFound("Document not found"));
    }
    private PolicyViolationException notFound(String message) {
        return new PolicyViolationException(ErrorCode.NOT_FOUND, message);
    }
}
