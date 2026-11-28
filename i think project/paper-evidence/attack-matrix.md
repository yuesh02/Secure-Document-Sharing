# Security attack-test matrix

| Threat | Existing evidence/test | Status |
|---|---|---|
| IDOR across owners | Controller/service ownership guards | Covered by existing security tests |
| Role escalation | `EndpointAuthorizationTest` and controller security tests | Covered |
| Forged/tampered JWT | `JwtServiceTest` | Covered |
| Credential hash comparison | `CredentialHasherTest` | Covered |
| Token expiry/revocation | Policy guard tests and service checks | Covered |
| Double release | Conditional request claim and guarded quota update | Unit/design evidence; container run pending |
| Quota race | `AccessPolicyRepository.consumePrint` conditional update | MySQL concurrency run pending |
| Malicious/oversized PDF | Upload validation tests | Resource-limit completeness requires further work |
| Path traversal upload name | Random storage filenames | Dedicated attack test pending |
| Admin document-content access | Admin endpoints expose metadata/audit only | Existing endpoint tests; integration proof pending |
| Brute-force login | Database-backed credential attempts | Service behavior implemented; dedicated integration test pending |

Pending items are explicitly not claimed as measured security results.
