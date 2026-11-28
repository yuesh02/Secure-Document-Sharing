# Phase 1 Pre-Fix Security Audit

## Scope

This audit records the behavior of the existing implementation before Phase 1
hardening changes. It is based on the source under `src/main/java` and the
Flyway schema under `src/main/resources/db/migration`.

## Findings

### Credential generation and QR payloads

- `PolicyService.generateAccessToken()` uses `SecureRandom` with 32 random
  bytes, giving 256 bits of token entropy.
- Tokens use unpadded URL-safe Base64 and are 43 characters long.
- The plaintext token is stored in `access_policies.token`.
- The same plaintext token is returned in the owner policy DTO and encoded
  directly as the QR payload.
- There is no separate manual credential format.
- Token lookup is reusable for VIEW and DOWNLOAD until policy revocation or
  document deletion. PRINT uses an approved-request single-use transition, but
  the policy token itself is not single-use.
- `resolveToken()` checks revocation and document deletion. Expiration is
  checked later by `PolicyGuard`, not at token resolution.
- No constant-time token comparison or token hash storage exists.

### Brute-force and replay protection

- `RateLimitFilter` is in-memory and process-local.
- Its key is remote IP plus request URI.
- It applies a fixed window to login and token-bearing endpoints.
- It has no database-backed counters, per-user limits, lockout, exponential
  backoff, or credential-attempt audit event.
- Failed login events are audited, but failed policy-token attempts are not
  represented by a dedicated credential-failure mechanism.

### Key management

- A fresh AES-256 document key is generated per document.
- AES-256-GCM is used for document encryption and for wrapping the document
  key.
- The wrapping key is loaded from the `APP_MASTER_KEY` environment property.
- The wrapped document key is stored in `document_keys`; the plaintext DEK is
  not stored in the database.
- There is no key-provider abstraction, KEK version, rotation, or rewrap job.
- A database-only attacker can obtain ciphertext and wrapped keys but not the
  environment-provided master key. A full backend compromise can access
  plaintext during legitimate decrypt/release operations.

### Approval and release atomicity

- Print release claims an approved request using a conditional
  `APPROVED -> RELEASED` update.
- It then consumes print quota with a conditional update requiring
  `current_print_count < max_print_count`, an active policy, and a future
  expiry.
- Both updates and subsequent decryption/watermarking are inside one
  transaction, so a later failure should roll back the state changes.
- The implementation requires real-MySQL concurrency evidence to establish
  the invariant under contention; no such evidence is claimed by this audit.

## Pre-fix gaps

1. Plaintext credential storage in the policy table.
2. No database-backed credential throttling or lockout.
3. No token-attempt backoff or dedicated audit event.
4. No key-provider abstraction or KEK rotation.
5. No explicit expiry check at token resolution.
6. No measured concurrency evidence yet.
