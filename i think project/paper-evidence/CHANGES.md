# Evidence-phase changes

- Added SHA-256 token lookup material and AES-GCM protected token recovery.
- Added database-backed login attempt tracking and lockout.
- Added the `RateLimiter` extension point.
- Added `KeyProvider`, environment-backed KEK loading, KEK version metadata, and
  rewrapping service.
- Added credential, key-management, quota-invariant, environment, and state
  machine documentation.
- Added unit coverage for constant-time credential matching and key rotation.

The changes do not claim that VIEW/DOWNLOAD credentials are one-time. That
remains a documented residual risk.
