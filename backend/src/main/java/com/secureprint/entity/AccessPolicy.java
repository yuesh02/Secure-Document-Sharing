package com.secureprint.entity;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import java.util.Set;
import java.util.HashSet;
@org.hibernate.annotations.DynamicUpdate
@Entity @Table(name="sp_access_policies")
public class AccessPolicy {
    @Id private UUID id;
    @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="document_id",nullable=false) private Document document;
    @Column(unique=true) private String token;
    @Column(name="token_hash", unique=true) private byte[] tokenHash;
    @Column(name="token_ciphertext") private byte[] tokenCiphertext;
    @Column(name="max_print_count") private Integer maxPrintCount;
    @Column(nullable=false) private int currentPrintCount;
    @Column(name="max_edit_count") private Integer maxEditCount;
    @Column(nullable=false) private int currentEditCount;
    @Column(name="expiry_timestamp",nullable=false) private Instant expiryTimestamp;
    @Column(nullable=false) private boolean revoked;
    @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="created_by",nullable=false) private User createdBy;
    @Column(nullable=false) private Instant createdAt;
    @ElementCollection
    @CollectionTable(name="sp_access_policy_actions", joinColumns=@JoinColumn(name="policy_id"))
    @Column(name="action", nullable=false)
    @Enumerated(EnumType.STRING)
    private Set<PolicyAction> actions = new HashSet<>();
    @Column(name="manual_hash") private byte[] manualHash;
    @Column(name="manual_ciphertext") private byte[] manualCiphertext;
    public void setManualCredential(byte[] hash, byte[] ciphertext) {
        manualHash=hash.clone(); manualCiphertext=ciphertext.clone();
    }
    public byte[] getManualCiphertext() { return manualCiphertext == null ? null : manualCiphertext.clone(); }
    @Column(name="shop_preview",nullable=false) private boolean shopPreview;
    public boolean isShopPreview(){return shopPreview;}
    public void setShopPreview(boolean enabled){shopPreview=enabled;}
    protected AccessPolicy() {}
    public AccessPolicy(UUID id, Document document, String token, Integer maxPrintCount, Integer maxEditCount,
                        Instant expiryTimestamp, User createdBy, Instant createdAt, Set<PolicyAction> actions) {
        this.id=id; this.document=document; this.token=token; this.maxPrintCount=maxPrintCount;
        this.maxEditCount=maxEditCount; this.expiryTimestamp=expiryTimestamp; this.createdBy=createdBy;
        this.createdAt=createdAt; this.actions=new HashSet<>(actions); this.currentPrintCount=0; this.currentEditCount=0; this.revoked=false;
    }
    public void reviseLimits(int copies, Instant expiry) {
        maxPrintCount = copies;
        expiryTimestamp = expiry;
    }
    public UUID getId() { return id; }
    public Document getDocument() { return document; }
    public String getToken() { return token; }
    public byte[] getTokenHash() { return tokenHash == null ? null : tokenHash.clone(); }
    public byte[] getTokenCiphertext() { return tokenCiphertext == null ? null : tokenCiphertext.clone(); }
    public void setCredentialMaterial(String token, byte[] tokenHash, byte[] tokenCiphertext) {
        this.token = token;
        this.tokenHash = tokenHash == null ? null : tokenHash.clone();
        this.tokenCiphertext = tokenCiphertext == null ? null : tokenCiphertext.clone();
    }
    public Integer getMaxPrintCount() { return maxPrintCount; }
    public int getCurrentPrintCount() { return currentPrintCount; }
    public Integer getMaxEditCount() { return maxEditCount; }
    public int getCurrentEditCount() { return currentEditCount; }
    public Instant getExpiryTimestamp() { return expiryTimestamp; }
    public boolean isRevoked() { return revoked; }
    public Set<PolicyAction> getActions() { return Set.copyOf(actions); }
    public void revoke() { this.manualHash=null; this.manualCiphertext=null; this.revoked=true; this.token=null; this.tokenHash=null; this.tokenCiphertext=null; }
}
