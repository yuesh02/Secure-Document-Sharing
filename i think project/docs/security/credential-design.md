# Credential design

## Policy credential

Policy credentials are generated with `SecureRandom` from 32 random bytes
(256 bits). The URL-safe, unpadded Base64 representation is 43 characters.
The plaintext credential is returned only when a policy is created and is
embedded in the owner-generated QR payload.

The database stores:

- `token_hash`: SHA-256 lookup material.
- `token_ciphertext`: AES-GCM protected token material for owner policy/QR
  retrieval.

The legacy `token` column remains for migration compatibility with pre-V2
rows; new policies leave it null. New token resolution uses the hash and
retains a legacy fallback only for rows created before V2.

The hash comparison uses `MessageDigest.isEqual`. Tokens are rejected when the
policy is expired, revoked, the document is deleted, or the print quota is
consumed. A successful print that consumes the final unit clears the token
material.

There is no separate manual-code credential in the current API. The only
external credential is the policy token/QR payload.

## Login protection

The HTTP rate limiter remains an injectable `RateLimiter` with the current
process-local `InMemoryRateLimiter` implementation. Login failures are also
tracked in the MySQL `credential_attempts` table by subject, IP address, and
endpoint. Five consecutive failures set a 15-minute lockout. A successful
login clears the failure row.

The database-backed login lockout is intended to remain effective across
application instances. A Redis-backed implementation can replace the
`RateLimiter` interface for distributed request throttling without changing
controllers.

## Limits and residual risk

The current implementation does not yet provide a distinct one-time
download token for VIEW/DOWNLOAD. A policy credential remains reusable for
those explicitly allowed actions until expiry or revocation. This is a known
residual risk and is not claimed as solved by this change.
