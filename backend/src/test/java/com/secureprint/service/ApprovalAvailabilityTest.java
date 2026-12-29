package com.secureprint.service;

import com.secureprint.dto.ActionRequestResponse;
import com.secureprint.entity.*;
import java.time.Instant;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class ApprovalAvailabilityTest {
    private final Instant now = Instant.parse("2026-01-01T12:00:00Z");
    private final User shop = new User("Shop", "shop@example.test", "", Role.PRINT_SHOP, UserStatus.ACTIVE, now);
    private final Document doc = new Document(UUID.randomUUID(), shop, "sample.pdf", "application/pdf", 100, now);
    private final AccessPolicy policy = new AccessPolicy(UUID.randomUUID(), doc, null, 2, null,
            now.plusSeconds(60), shop, now, Set.of(PolicyAction.PRINT));
    private final ActionRequest request = new ActionRequest(UUID.randomUUID(), doc, policy, RequestType.PRINT, shop, now, 2);

    private String issue(Instant at) {
        request.setStatus(RequestStatus.APPROVED);
        return ActionRequestResponse.from(request, at).approvalIssue();
    }

    @Test void expiresAtDeadline() {
        assertNull(issue(now));
        assertEquals("EXPIRED", issue(now.plusSeconds(60)));
    }
    @Test void revoked() {
        policy.revoke();
        assertEquals("ACCESS_CLOSED", issue(now));
    }
    @Test void deleted() {
        doc.markDeleted(now);
        assertEquals("ACCESS_CLOSED", issue(now));
    }
    @Test void insufficientRemainingCopies() {
        policy.reviseLimits(1, now.plusSeconds(60));
        assertEquals("INSUFFICIENT_COPIES", issue(now));
    }
    @Test void releaseRemainsHistoricalAfterExpiry() {
        request.setStatus(RequestStatus.RELEASED);
        assertNull(ActionRequestResponse.from(request, now.plusSeconds(120)).approvalIssue());
    }
}
