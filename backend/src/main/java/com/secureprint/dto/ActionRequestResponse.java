package com.secureprint.dto;
import com.secureprint.entity.ActionRequest;
import com.secureprint.entity.RequestStatus;
import com.secureprint.entity.RequestType;
import java.time.Instant;
import java.util.UUID;
public record ActionRequestResponse(UUID id, UUID documentId, UUID policyId, RequestType type,
                                    Long requestedBy, RequestStatus status, Instant requestedAt,
                                    Instant decidedAt, Instant releasedAt, UUID transactionId, int copies, String device, String printer, UUID version,String settings,
                                    String approvalIssue) {
    public static ActionRequestResponse from(ActionRequest r, Instant now) {
        var policy = r.getPolicy();
        String issue = null;
        if (r.getStatus() == RequestStatus.APPROVED) {
            if (!now.isBefore(policy.getExpiryTimestamp())) issue = "EXPIRED";
            else if (policy.isRevoked() || r.getDocument().isDeleted()) issue = "ACCESS_CLOSED";
            else if (policy.getMaxPrintCount() == null ||
                    r.getCopies() > policy.getMaxPrintCount() - policy.getCurrentPrintCount()) issue = "INSUFFICIENT_COPIES";
        }
        return new ActionRequestResponse(r.getId(), r.getDocument().getId(), policy.getId(), r.getType(),
                r.getRequestedBy().getId(), r.getStatus(), r.getRequestedAt(), r.getDecidedAt(), r.getReleasedAt(),
                r.getTransactionId(), r.getCopies(), r.getAuthorizedDevice(), r.getAuthorizedPrinter(),
                r.getAuthorizedVersion(), r.getSettings(), issue);
    }
}
