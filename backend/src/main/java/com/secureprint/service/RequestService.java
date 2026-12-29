package com.secureprint.service;

import com.secureprint.dto.*;
import com.secureprint.entity.*;
import com.secureprint.exception.*;
import com.secureprint.repository.*;
import java.time.Clock;
import java.time.Instant;
import java.util.UUID;
import org.springframework.data.domain.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class RequestService {
    private final ActionRequestRepository requests;
    private final PolicyService policies;
    private final UserRepository users;
    private final AuditService audit;
    private final Clock clock;
    private final PolicyGuard guard;
    private final DocumentVersionRepository versionRepository;
    private final BlobStorage storage;
    @org.springframework.beans.factory.annotation.Autowired private DeviceJobs jobs;

    public RequestService(ActionRequestRepository requests, PolicyService policies, UserRepository users,
                          AuditService audit, Clock clock, PolicyGuard guard,
                          DocumentVersionRepository versionRepository,
                          BlobStorage storage) {
        this.requests=requests; this.policies=policies; this.users=users; this.audit=audit; this.clock=clock; this.guard=guard;
        this.versionRepository=versionRepository; this.storage=storage;
    }

    @Transactional
    public ActionRequestResponse create(Long shopId, CreateRequest input) {
        User shop = users.findById(shopId).orElseThrow(() -> notFound());
        AccessPolicy policy;
        int copies;
        try {
            policy = policies.resolveToken(input.token());
            if (input.type() != RequestType.PRINT) throw violation(ErrorCode.ACTION_NOT_ALLOWED, "Only PRINT requests are supported");
            guard.check(policy, PolicyAction.PRINT);
            int remaining = policy.getMaxPrintCount() - policy.getCurrentPrintCount();
            copies = ownerCount(remaining, requests.ownerCopies(policy.getId()), input.copies());
            if (requests.existsByPolicyAndRequestedByAndTypeAndStatus(policy, shop, RequestType.PRINT, RequestStatus.PENDING)) {
                throw violation(ErrorCode.INVALID_STATE, "A pending request already exists");
            }
        } catch (PolicyViolationException ex) {
            reject(shop, policyOrNull(input.token()), ex.getMessage());
            throw ex;
        }
        ActionRequest request = new ActionRequest(UUID.randomUUID(), policy.getDocument(), policy, RequestType.PRINT, shop, Instant.now(clock), copies);
        String printer=requests.registeredPrinter(input.device().toString(), shopId)
                .orElseThrow(() -> violation(ErrorCode.INVALID_STATE, "Choose a registered workstation"));
        jobs.requireSupport(input.device().toString(),request.getCopies(),input.settings());
        DocumentVersion version=versionRepository.findByDocumentAndStatus(policy.getDocument(), VersionStatus.ACTIVE)
                .orElseThrow(this::notFound);
        byte[] digest = ActionRequest.contentDigest(storage.read(version.getEncryptedPath()));
        request.bindPrinter(input.device(), printer, version.getId(), digest,input.settings());
        if (requests.redeemGrant(policy.getId(), input.device().toString(), version.getId(), digest, request.getCopies(),request.getSettings()) == 1) {
            request.setStatus(RequestStatus.APPROVED);
            request.setDecidedAt(Instant.now(clock));
            request.setDecisionNote("Owner preauthorized this exact workstation, version and copy count");
            audit.record(policy.getDocument().getOwner(),policy.getDocument(),AuditAction.REQUEST_APPROVED,"Exact print grant redeemed");
        }
        requests.save(request);
        audit.record(shop, policy.getDocument(), AuditAction.REQUEST_CREATED, "PRINT request created");
        return toResponse(request);
    }

    @Transactional(readOnly=true)
    public ActionRequestResponse get(Long actorId, UUID id) {
        ActionRequest request = requests.findById(id).orElseThrow(this::notFound);
        if (!request.getRequestedBy().getId().equals(actorId)
                && !request.getDocument().getOwner().getId().equals(actorId)) throw notFound();
        return toResponse(request);
    }

    @Transactional(readOnly=true)
    public ActionRequestPageResponse mine(Long shopId, int page, int size) {
        Page<ActionRequest> result = requests.findByRequestedById(shopId, pageable(page,size));
        return page(result);
    }
    @Transactional(readOnly=true)
    public PageResponse<ActionRequestResponse> mine(Long shopId, RequestStatus status, int page, int size) {
        Pageable paging = pageable(page, size);
        Page<ActionRequest> result;
        if (status == RequestStatus.APPROVED) result = requests.findReadyToPrint(shopId, clock.instant(), paging);
        else if (status == null) result = requests.findByRequestedById(shopId, paging);
        else result = requests.findByRequestedByIdAndStatus(shopId, status, paging);
        return PageResponse.of(result.map(this::toResponse));
    }

    @Transactional(readOnly=true)
    public ActionRequestPageResponse pendingForOwner(Long ownerId, int page, int size) {
        Page<ActionRequest> result = requests.findByDocumentOwnerIdAndStatus(ownerId, RequestStatus.PENDING, pageable(page,size));
        return page(result);
    }

    @Transactional
    public void approve(Long ownerId, UUID id, String note) {
        ActionRequest request = ownerRequest(ownerId, id);
        if (request.getStatus() == RequestStatus.APPROVED) return;

        if (request.getType() != RequestType.PRINT)
            throw violation(ErrorCode.ACTION_NOT_ALLOWED, "Only print requests can be approved");
        AccessPolicy policy = request.getPolicy();
        guard.check(policy, PolicyAction.PRINT);
        if (policy.isRevoked() || request.getDocument().isDeleted()
                || request.getCopies() > policy.getMaxPrintCount() - policy.getCurrentPrintCount()
                || request.getAuthorizedDevice() == null
                || requests.registeredPrinter(request.getAuthorizedDevice(),request.getRequestedBy().getId()).isEmpty()) {
            throw violation(ErrorCode.INVALID_STATE, "This request needs a new print authorization");
        }
        int changed = requests.decide(id, RequestStatus.APPROVED.name(), note, Instant.now(clock));
        if (changed != 1) {
            reject(request.getDocument().getOwner(), request.getDocument(), "Request is no longer pending");
            throw violation(ErrorCode.INVALID_STATE, "Request is no longer pending");
        }
        audit.record(request.getDocument().getOwner(), request.getDocument(), AuditAction.REQUEST_APPROVED, "Request approved");
    }

    @Transactional
    public void reject(Long ownerId, UUID id, String note) {
        ActionRequest request = ownerRequest(ownerId, id);
        if (request.getStatus() == RequestStatus.REJECTED) return;

        int changed = requests.decide(id, RequestStatus.REJECTED.name(), note, Instant.now(clock));
        if (changed != 1) {
            reject(request.getDocument().getOwner(), request.getDocument(), "Request is no longer pending");
            throw violation(ErrorCode.INVALID_STATE, "Request is no longer pending");
        }
        audit.record(request.getDocument().getOwner(), request.getDocument(), AuditAction.REQUEST_REJECTED, "Request rejected");
    }

    private ActionRequest ownerRequest(Long ownerId, UUID id) {
        ActionRequest request = requests.lockDecision(id).orElseThrow(this::notFound);
        if (!request.getDocument().getOwner().getId().equals(ownerId)) {
            User actor = users.findById(ownerId).orElse(null);
            reject(actor, request.getDocument(), "Request does not belong to owner");
            throw notFound();
        }
        return request;
    }

    static int ownerCount(int remaining, java.util.Optional<Integer> grant, Integer requested) {
        int copies = grant.orElse(remaining);
        if (copies < 1 || copies > remaining)
            throw new PolicyViolationException(ErrorCode.PRINT_LIMIT_REACHED, "Insufficient remaining copies");
        if (requested != null && requested != copies)
            throw new PolicyViolationException(ErrorCode.VALIDATION_ERROR, "Only the document owner can set the copy count");
        return copies;
    }

    private PolicyViolationException notFound() { return violation(ErrorCode.NOT_FOUND, "Request not found"); }
    private PolicyViolationException violation(ErrorCode code, String message) { return new PolicyViolationException(code, message); }
    private void reject(User actor, Document document, String reason) { audit.recordRejected(actor, document, AuditAction.REQUEST_REJECTED, reason); }
    private Document documentOrNull(AccessPolicy policy) { return policy == null ? null : policy.getDocument(); }
    private Document policyOrNull(String token) {
        try { return documentOrNull(policies.resolveToken(token)); } catch (RuntimeException ignored) { return null; }
    }
    private Pageable pageable(int page, int size) {
        return PageRequest.of(Math.max(0,page), Math.min(Math.max(1,size),100), Sort.by("requestedAt").descending());
    }
    private ActionRequestPageResponse page(Page<ActionRequest> result) {
        return new ActionRequestPageResponse(result.map(this::toResponse).getContent(), result.getNumber(), result.getSize(), result.getTotalElements(), result.getTotalPages());
    }
    private ActionRequestResponse toResponse(ActionRequest r) {
        return ActionRequestResponse.from(r, clock.instant());
    }
}
