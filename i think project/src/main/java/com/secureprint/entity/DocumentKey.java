package com.secureprint.entity;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import org.springframework.data.domain.Persistable;
@Entity @Table(name="sp_document_keys")
public class DocumentKey implements Persistable<UUID> {
    @Id @Column(name="document_id") private UUID documentId;
    @OneToOne @MapsId @JoinColumn(name="document_id") private Document document;
    @Column(name="wrapped_key", nullable=false) private byte[] wrappedKey;
    @Column(nullable=false) private Instant createdAt;
    @Column(name="key_version", nullable=false) private int keyVersion = 1;
    @Transient private boolean newRecord;
    protected DocumentKey() {}
    public DocumentKey(Document document, byte[] wrappedKey, Instant createdAt) {
        this.document = document; this.documentId = document.getId(); this.wrappedKey = wrappedKey;
        this.createdAt = createdAt; this.newRecord = true;
    }
    public DocumentKey(Document document, byte[] wrappedKey, Instant createdAt, int keyVersion) {
        this(document, wrappedKey, createdAt);
        this.keyVersion = keyVersion;
    }
    @Override public UUID getId() { return documentId; }
    @Override public boolean isNew() { return newRecord; }
    @PostLoad @PostPersist void markNotNew() { this.newRecord = false; }
    public UUID getDocumentId() { return documentId; }
    public byte[] getWrappedKey() { return wrappedKey.clone(); }
    public int getKeyVersion() { return keyVersion; }
    public void rewrap(byte[] newWrappedKey, int newVersion) {
        this.wrappedKey = newWrappedKey.clone();
        this.keyVersion = newVersion;
    }
}
