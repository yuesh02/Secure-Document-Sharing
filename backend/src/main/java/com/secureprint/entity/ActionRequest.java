package com.secureprint.entity;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
@Entity @Table(name="sp_action_requests")
public class ActionRequest {
    @Id private UUID id;
    @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="document_id",nullable=false) private Document document;
    @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="policy_id",nullable=false) private AccessPolicy policy;
    @Enumerated(EnumType.STRING) @Column(nullable=false) private RequestType type;
    @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="requested_by",nullable=false) private User requestedBy;
    @Enumerated(EnumType.STRING) @Column(nullable=false) private RequestStatus status;
    @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="pending_version_id") private DocumentVersion pendingVersion;
    @Column(name="transaction_id") private UUID transactionId;
    @Column(name="decision_note") private String decisionNote;
    @Column(name="requested_at",nullable=false) private Instant requestedAt;
    @Column(name="decided_at") private Instant decidedAt;
    @Column(name="released_at") private Instant releasedAt;
    @Column(nullable=false, updatable=false) private int copies = 1;
    @Column(updatable=false,nullable=false) private String settings=com.secureprint.agent.PrintSettings.DEFAULT;
    public String getSettings(){return settings;}
    public int getCopies() { return copies; }
    public ActionRequest(UUID id, Document document, AccessPolicy policy, RequestType type, User shop, Instant now, int copies) {
        this(id, document, policy, type, shop, now);
        if (copies < 1 || copies > 999) throw new IllegalArgumentException("Invalid copy count");
        this.copies = copies;
    }
    @org.hibernate.annotations.JdbcTypeCode(java.sql.Types.CHAR) @Column(name="authorized_device",length=36,updatable=false) private String authorizedDevice;
    @Column(name="authorized_printer",updatable=false) private String authorizedPrinter;
    @Column(name="authorized_version",updatable=false) private UUID authorizedVersion;
    @org.hibernate.annotations.JdbcTypeCode(java.sql.Types.BINARY) @Column(name="authorized_digest",length=32,updatable=false) private byte[] authorizedDigest;
    public void bindPrinter(UUID device, String printer, UUID version, byte[] digest,String settings) {
        if (authorizedDevice != null) throw new IllegalStateException("Request already bound");
        this.settings=com.secureprint.agent.PrintSettings.normalize(settings); authorizedDevice=device.toString(); authorizedPrinter=printer; authorizedVersion=version; authorizedDigest=digest.clone();
    }
    public String getAuthorizedDevice(){return authorizedDevice;}
    public String getAuthorizedPrinter(){return authorizedPrinter;}
    public UUID getAuthorizedVersion(){return authorizedVersion;}
    public boolean matchesContent(byte[] bytes){
        return authorizedDigest != null && java.security.MessageDigest.isEqual(authorizedDigest, contentDigest(bytes));
    }
    public static byte[] contentDigest(byte[] bytes){
        try { return java.security.MessageDigest.getInstance("SHA-256").digest(bytes); }
        catch(java.security.NoSuchAlgorithmException e){throw new IllegalStateException(e);}
    }
    protected ActionRequest() {}
    public ActionRequest(UUID id, Document document, AccessPolicy policy, RequestType type, User requestedBy, Instant requestedAt) {
        this.id=id; this.document=document; this.policy=policy; this.type=type; this.requestedBy=requestedBy;
        this.status=RequestStatus.PENDING; this.requestedAt=requestedAt;
    }
    public UUID getId(){return id;}
    public Document getDocument(){return document;}
    public AccessPolicy getPolicy(){return policy;}
    public RequestType getType(){return type;}
    public User getRequestedBy(){return requestedBy;}
    public RequestStatus getStatus(){return status;}
    public UUID getTransactionId(){return transactionId;}
    public Instant getRequestedAt(){return requestedAt;}
    public Instant getDecidedAt(){return decidedAt;}
    public Instant getReleasedAt(){return releasedAt;}
    public DocumentVersion getPendingVersion(){return pendingVersion;}
    public void setPendingVersion(DocumentVersion pendingVersion){this.pendingVersion=pendingVersion;}
    public void setStatus(RequestStatus status){this.status=status;}
    public void setDecisionNote(String note){this.decisionNote=note;}
    public void setDecidedAt(Instant value){this.decidedAt=value;}
    public void setTransactionId(UUID value){this.transactionId=value;}
    public void setReleasedAt(Instant value){this.releasedAt=value;}
}
