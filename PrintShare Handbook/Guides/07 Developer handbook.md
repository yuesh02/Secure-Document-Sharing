# PrintShare | Architecture and contributor handbook

**Audience** — a developer joining the project, a reviewer evaluating the design or a maintainer diagnosing a failed print. Start with [the run and demo guide](03%20Run%20and%20demo.md) to see the system before changing it. This guide describes the source on main at `85a72f0`. Older status reports describe earlier milestones.

## 1. Mental model

A customer uploads content, defines the permitted use and gives a shop a short-lived credential. The shop requests a particular operation. Only an enrolled workstation can collect a printable release. The owner can later see an outcome and a separate cleanup receipt.

| Term | Meaning |
|---|---|
| Document | Owner's logical record. The actual encrypted content is stored separately. |
| Version | A particular encrypted representation associated with that document. Retained internally for storage and owner operations. |
| Policy | Shared expiry, revocation and copy budget behind both access codes. |
| Exact grant | The owner's advance agreement to a specific device, copy count and settings. |
| Request | A shop's proposed operation, with a decision from the owner or an exact grant. |
| Device | An enrolled workstation and named printer queue under one approved shop. |
| Job | A delivery attempt for an approved request. It can fail independently of approval. |
| Receipt | An owner-facing view of release, remaining allowance, access closure and cleanup. |

These distinctions explain why a successful approval does not prove dispatch, a queue entry does not consume a copy by itself, and a closed code does not guarantee that background deletion has finished.

~~~text
 Owner browser         Shop browser          Admin browser
     |                  | metadata, PNG           |
     +------------------+-------------------------+
                        | HTTP locally / HTTPS outside the lab
                 Spring Boot application
                 controllers and security
                 policy, release, cleanup
                    |             |
             MySQL transactions   encrypted blob storage
                    |
           device-authenticated API
                    ^  status, claim, signed response, result
              Windows print agent
                    |
             Windows print queue
~~~

The device API belongs to Spring Boot. The agent makes outbound requests and never connects to MySQL. The diagram groups responsibilities, not separate backend services.

## 2. Design decisions and limits

| Choice | Reason | Consequence for maintainers |
|---|---|---|
| One Spring Boot process | Keep role enforcement, approval, accounting and delivery close to the same database transaction. | Preserve transactional boundaries when extracting helpers. Avoid performing irreversible printer operations in a request handler. |
| React portal with three role trees | Shared controls and authentication with different tasks for each role. | A hidden button cannot protect a resource. Every API call needs its own authorization decision. |
| MySQL, JPA and targeted SQL | Entity repositories handle ordinary reads. Direct SQL expresses conditional counters, queue claims and row locking. | An in-memory substitute cannot establish the MySQL concurrency guarantees. Test the real SQL. |
| Encrypted blobs plus wrapped per-document keys | Separate large files from relational metadata and allow key removal without rewriting every file. | Restoring a database alone cannot recover documents. Losing the matching master key can make data unrecoverable. |
| Local Windows worker | The browser cannot reliably enforce a copy count once it receives a usable PDF. | The workstation, spooler and printer remain trusted. Restrict administrator access to that machine. |
| Conservative delivery recovery | A network failure can happen after Windows accepts a job but before the server hears about it. | Keep the consumed allowance and require human review. Automatic replay could release an extra copy. |
| Asynchronous cleanup | A database transaction cannot atomically remove a filesystem object and confirm device cleanup. | Surface pending and completed cleanup separately. Retain retry records across restarts. |

The system cannot prevent a person photographing paper, capturing a permitted preview or abusing a compromised workstation. A watermark supports traceability. It cannot guarantee confidentiality after release. “Sent to printer” means submission to the Windows queue. Physical output and collection require separate evidence.

## 3. Repository map

Paths with spaces must be quoted. The historical package and database names use secureprint and sp_. Renaming those to match the product label can break migrations, launchers and service installation.

~~~text
.
|-- i think project/                       Java application and Windows worker
|   |-- pom.xml                            Spring Boot dependencies and build
|   |-- Start-Local.ps1                     Windows development launcher
|   |-- Print-Agent.ps1, Pair-Agent.ps1     console worker and enrollment
|   |-- Install-Agent.ps1                   Windows service installation
|   |-- src/main/java/com/secureprint/
|   |   |-- SecurePrintApplication.java     server entry point
|   |   |-- config/, security/              runtime settings, identity, keys, filters
|   |   |-- controller/, dto/, exception/   HTTP surface, validation, errors
|   |   |-- entity/, repository/            persisted model and database queries
|   |   |-- service/, scheduler/            workflow and background processing
|   |   +-- agent/                          device protocol and printing
|   |-- src/main/resources/                 application YAML and db migrations
|   |-- src/test/                           JVM tests
|   |-- tests/                              disposable integration and fault drills
|   +-- ops/                                backup and restore tools
|-- printshare frontend/
|   |-- package.json, package-lock.json     npm scripts and dependency lock
|   |-- src/main.jsx, src/App.jsx           React bootstrap, routing and role gates
|   |-- src/api/, src/context/              HTTP client, loading and session state
|   |-- src/layouts/, src/components/       shell and shared controls
|   |-- src/pages/                          auth, owner, shop and admin screens
|   |-- src/index.css                       Tailwind and shared visual rules
|   +-- tests/                              browser journeys and screen capture
|-- tools/                                  packaging and release checks
|-- mysql/                                  container database build
+-- .github/workflows/verify.yml            continuous integration
~~~

The backend uses Spring Boot, Spring Security, Hibernate, Flyway, PDFBox and Java cryptography. Use JDK 21 locally. The frontend uses React 19, React Router 7, Vite 8, Tailwind 4, Axios, Lucide, html5-qrcode and Playwright Core for browser tests. Check pom.xml and package-lock.json for exact resolved versions before upgrading. Build output and local secrets are not editable source.

## 4. Read the code in workflow order

All Java paths below are relative to `i think project/src/main/java/com/secureprint`. UI paths are relative to `printshare frontend/src`.

### Identity and session

1. Start at `pages/auth/Login.jsx`, `context/AuthContext.jsx` and `api/axios.js`. The UI reads the role for navigation and keeps session data in sessionStorage. Treat any script injection as a risk to the session.
2. Follow `controller/AuthController` through `service/AuthService` and `security/AccountSecurity`. Public registration is for customers and print shops. Approval is an administrative action. Admin bootstrap uses server configuration.
3. `security/JwtAuthFilter` and `JwtService` handle bearer identity. `RefreshSessions` backs renewable sessions. Refresh and logout require the session request header. Check the Axios interceptor before modifying cookie, origin or expiration behavior.
4. `StartupSecurity` validates release settings. Local password-only admin login is explicitly warned about when no authenticator secret is configured. Staging and production require strong independent secrets, a configured authenticator, matching HTTPS origin, secure cookies and restricted API documentation. Keep production secrets out of frontend variables.
5. `CredentialAttemptService`, `RateLimitFilter` and `DatabaseRateLimiter` cover different forms of repeated requests. Keep failed authentication, invalid codes and retries distinguishable without logging sensitive values.

### Upload and storage

Start at `pages/user/MyDocuments.jsx` and `PrintSetup.jsx`. `DocumentController` accepts multipart field file. `RetryService` handles keyed retries. `DocumentService` checks size and available owner storage under a lock, validates content and persists metadata. The default multipart ceiling is 10 MiB for both file and request, so multipart overhead matters at the boundary.

`CryptoService` uses AES-GCM. A document key encrypts content and a separately supplied key wraps the document key. `security/KeyProvider` and `EnvironmentKeyProvider` isolate key configuration. `BlobStorage` and `FileStorageService` isolate file operations. `UploadJournal` records work that could otherwise leave orphaned files on a crash. Inspect `PrintableDocument` and `OfficeConversion` for conversion paths. Keep ordinary PDF printing independent of optional tooling.

When debugging upload failures, distinguish HTTP request limits, parser rejection, quota, database write failure and storage permissions. Do not log supplied PDF bytes, filenames containing personal data or access credentials.

### Authorization

`PolicyController` and `PolicyService` create the policy and QR. `ExactPrintController` associates advance authorization with a workstation. `PolicyGuard` checks policy eligibility. `RequestService` validates the request and determines the approval path.

- **Review each request** lets the shop propose the printer and settings. The owner reviews the submitted operation.
- **Approve in advance** binds shop through the selected device along with copies and settings. A different request cannot use the earlier agreement as blanket authorization.
- The manual code and QR token are alternative credentials for the same allowance. A two-copy release against a two-copy policy leaves zero under both credentials.
- `AccessController` serves an owner-permitted first-page PNG with no-store caching through the preview route. `AccessService.shopPreview` enforces the shop restriction. The old shop document route denies access. Never implement preview by sending a PDF to a hidden viewer.

### Dispatch, release and outcome

~~~text
Shop submits request -> PENDING -> owner approves or rejects
Matching exact grant -----------> APPROVED
APPROVED -> dispatch -> QUEUED -> agent claims -> CLAIMED
                           |                         |
                           +-> EXPIRED               +-> SPOOLED
                                                     +-> OUTCOME_UNKNOWN
FAILED or OUTCOME_UNKNOWN -> admin review -> RESOLVED or REISSUE_REQUESTED
~~~

This is a workflow diagram. Request status, policy eligibility and delivery state live in different records. Some stale states are derived by the read query.

1. `DeviceJobs` checks shop ownership, approved device and fresh capabilities. A duplicate dispatch for the same request must not create a second printable delivery. The queued window is two minutes.
2. The enrolled agent reports printer readiness and claims through `DeviceController`. The claim query uses `FOR UPDATE SKIP LOCKED` so workers can avoid the same locked job. Eligibility is checked again. A heartbeat older than one minute is stale.
3. The claim changes the job to CLAIMED and calls `AccessService.release`. The repository's conditional `consumePrint` update charges the requested **copies** against the current policy. Reading a counter then writing a calculated value in two independent operations would permit races.
4. The release path decrypts content and calls `WatermarkService`. `agent/JobSignature` uses a SHA-256 content digest and HMAC-SHA256. The agent checks the received release, processes the authorized settings and submits to the Windows queue.
5. `agent/PrintAgent` handles local recovery and result reporting. An acknowledgement retry must describe the original delivery. Never submit another print to recover an acknowledgement. A stale claim after five minutes appears as unknown for review. The reviewer checks queue and operator evidence and records a decision. A reissue request is not proof that a replacement has printed.

### Expiry and deletion

Follow `scheduler/CleanupJob` → `CleanupService` → `BlobDeletionWorker`. Temporary uploads with no policy become eligible after 24 hours. Expired, revoked or exhausted access can end before object deletion. The cleanup path protects unresolved deliveries and treats retained historical documents separately.

When eligible, the service queues encrypted versions for deletion, closes pending access, removes the document key, marks the document deleted and records the event. The worker processes outstanding storage deletion. The Windows agent owns its temporary artifacts. Look at the owner receipt's accessClosed, remaining and cleanupComplete independently. A retained audit entry or original file on the customer's laptop is not evidence that server cleanup failed. Backups have their own lifecycle.

## 5. API navigation

Paths below are relative to the API origin. For exact DTO fields, response types, methods and validation, inspect the named controllers and their DTOs. Never trust IDs, role names or asserted ownership supplied by the browser.

| Caller | Main routes | Code to inspect |
|---|---|---|
| Public or current session | `/auth/signup`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/sessions/revoke` | AuthController, RefreshSessions |
| Account holder or recovery link | `/auth/account/verify/request`, `/auth/account/verify`, `/auth/account/reset/request`, `/auth/account/reset`, `DELETE /account` | AccountController, AccountDeletionController |
| Owner | `/documents`, `/documents/{id}`, `/documents/summary`, `/documents/{id}/versions` and version content | DocumentController, OwnerDashboardController, VersionController |
| Owner | `/documents/{id}/policy`, `/policies/{id}/qr`, `/preview-setting`, `/revoke` and `/exact-grant` under the same policy prefix | PolicyController, ExactPrintController |
| Owner | `/print-directory`, `/owners/me/requests`, `/owners/me/pending-requests`, `/owners/me/print-receipts`, `/audit`, `/documents/{id}/audit` | OwnerRequestController, OwnerDashboardController, AuditController, ExactPrintController |
| Owner decision | `POST /requests/{id}/approve` or `/reject` | RequestController, RequestService |
| Shop | `POST /requests`, `/requests/mine`, `POST /requests/preview`, `POST /requests/{id}/dispatch`, `/shop/devices`, `/shop/device-jobs` | RequestController, AccessController, DeviceController |
| Admin | `/auth/provision`, `/admin/users`, `/admin/users/{id}/status`, `/admin/stats`, `/admin/documents`, `/admin/audit`, `/admin/operations` | AuthController, AdminController, AdminAuditController, OperationsController |
| Admin | `/admin/print-devices`, `DELETE /admin/print-devices/{id}`, `/admin/device-jobs/review`, `/admin/device-jobs/{id}/resolve` | DeviceController |
| Pairing code or enrolled agent | `/agent/pair`, `/agent/status`, `/agent/claim`, `/agent/jobs/{id}/result` | DeviceController, DeviceJobs |
| Readiness probe | `GET /ready` | ReadinessController |

For upload and request retries, retain the same Idempotency-Key UUID for the same logical operation. `RetryService` serializes operations by actor, compares input fingerprints and returns the original result ID. A changed payload under the same key is a conflict. A deliberate new operation gets a new key.

## 6. Database and configuration

Use the SQL migrations as the schema reference. The Windows launcher selects db/shared-local and sp_flyway_history. The default path uses db/migration. `config/MigrationConfig` adds db/common. These are alternative histories plus common changes. Do not apply both base histories to one schema. The fresh walkthrough applied 14 migrations through V18. Missing intermediate version numbers in that lineage are intentional.

| Tables in the current sp_ schema | Responsibility |
|---|---|
| sp_users, sp_refresh_sessions, sp_account_links, sp_erased_accounts | Account state, sign-in renewal, recovery and erasure records |
| sp_documents, sp_document_versions, sp_document_keys | Owner, file metadata, version paths and wrapped key material |
| sp_access_policies, sp_access_policy_actions, sp_exact_print_grants | Credential policy, expiry, count, permitted action and exact job binding |
| sp_action_requests | Requested operation, shop, authorized device, settings, copies and decision |
| sp_print_devices, sp_device_jobs | Enrollment, pairing, readiness, capability and delivery state |
| sp_operation_locks, sp_retry_keys | Actor serialization, retry fingerprint and previous result |
| sp_upload_intents, sp_blob_deletions | Interrupted upload recovery and pending removal |
| sp_audit_logs, sp_credential_attempts, sp_rate_windows | Event history and abuse controls |

For a schema change add a higher-numbered forward migration. Test it on an empty database and a disposable restored copy of the relevant prior schema. Verify preserved rows and Hibernate validation. Never rewrite an applied script, manually fix migration checksums or test cleanup on customer data.

| Setting | Why it matters |
|---|---|
| DB_URL, DB_USERNAME, DB_PASSWORD | Use an isolated schema with scoped grants. |
| SERVER_ADDRESS, SERVER_PORT, CORS_ALLOWED_ORIGIN, SECUREPRINT_PORTAL_URL | Listener, exact permitted browser origin and account link origin. |
| VITE_API_BASE_URL | Public API origin consumed by Vite. Restart or rebuild when changed. |
| APP_MASTER_KEY, APP_ADDITIONAL_KEYS, JWT_SECRET | Independent wrapping keys and token authentication. See KeyRotationService before replacing keys. |
| STORAGE_DIRECTORY, UPLOAD_MAX_BYTES, CLEANUP_INTERVAL_MS | Blob root, multipart boundary and cleanup timing. Default cleanup scheduling is 60 seconds. The prepared walkthrough uses five seconds. |
| ADMIN_EMAIL, ADMIN_PASSWORD, SECUREPRINT_ADMIN_TOTP_HEX | Admin bootstrap and authenticator setup. Never embed them in source, screenshots or build arguments. |
| SECUREPRINT_PUBLIC_SIGNUP, SECUREPRINT_VERIFY_EMAIL, SPRING_MAIL_* | Registration and transactional email. Test real delivery separately with an authorized mailbox. |
| SECUREPRINT_APPROVED_PRINTERS, SECURE_PRINT_API_URL, SECURE_PRINT_JOURNAL | Server queue allowlist, agent origin and recovery state. Protect the journal. |

`OperationsMonitor` purges audit rows older than 90 days in bounded batches. Review the separate retention policies for backup archives and external logs. Monitor readiness, outstanding cleanup and ambiguous deliveries. Readiness alone cannot prove that any particular printer is online.

## 7. Frontend change map

`App.jsx` defines lazy routes. Each role has a dashboard and settings. Start from the route, then inspect its page, the shared component, the Axios call and finally the controller. Avoid duplicating role or validation logic in a new component.

| Paths | Main components |
|---|---|
| /login, /register, /account/reset, /account/verify, /privacy, /terms | auth/Login, Register, AccountRecovery and Legal |
| /user/dashboard, /user/documents, /user/approvals, /user/audit | UserDashboard, MyDocuments, PrintSetup, PendingApprovals and AuditHistory |
| /shop/dashboard, /shop/scan-token, /shop/requests, /shop/approved-jobs | ShopDashboard, ScanToken, QrScanner, ShopRequests and ShopApprovedJobs |
| /admin/dashboard, /admin/users, /admin/print-shops, /admin/documents, /admin/audit-logs | AdminDashboard, Users, PrintShops, DeliveryReview and shared records/history views |
| /user/settings, /shop/settings, /admin/settings | Shared account settings |

Preserve visible focus, label associations, dialog cancel and focus return, keyboard submission, touch targets and narrow-screen layout. Make loading, empty, success, failure and retry states explicit. Clear sensitive previews when a code changes. Do not persist codes in URLs or analytics. Keep QR scanner code off the first login bundle.

## 8. Recipes for common changes

**Change a print setting.** Trace PrintSetup and ScanToken → request DTO → PrintSettings and PrinterProfile → exact grant comparison → DeviceJobs capability validation → JobSignature → PrintAgent. Test supported and unsupported queues, changed settings after approval and old persisted settings. UI defaults must not silently override a signed choice.

**Change access lifetime or copy limits.** Check UI bounds, server DTO validation, PolicyGuard, the repository consumePrint update, cleanup and receipt rendering. Exercise the exact expiry instant, last available copy, simultaneous QR and manual use, duplicate dispatch and unknown outcome.

**Add a metadata field.** Decide whether the shop is allowed to see it. Add the migration, mapping and role-specific DTO. Update existing projections, sorting, pagination and empty states. Test with two owners and two shops. Never serialize an entire persistence entity simply to expose one field.

**Investigate a missing print.** Record the request and job identifiers privately. Check approval, authorized device, latest heartbeat, queue age, claim, agent journal and Windows queue in order. Determine whether release may have happened before taking any action. If uncertain, use admin review. Do not delete the journal or reset the copy counter.

**Investigate a missing receipt.** Check the policy deadline and quota, outstanding delivery reviews, document retention class, cleanup schedule and blob deletion retry records. A key deletion and a file deletion can finish at different times. Fix the worker or permission fault and observe retry completion.

## 9. Test, review and release

From the repository root use separate PowerShell terminals for the following groups. Run in a development checkout. npm ci replaces installed dependencies, so stop that checkout's Vite process first.

~~~powershell
Set-Location '.\i think project'
mvn -B clean verify
~~~

~~~powershell
Set-Location '.\printshare frontend'
npm.cmd ci
npm.cmd run lint
npm.cmd run build
~~~

For real database concurrency and the Windows workflow use an isolated test workstation with MySQL client and server binaries in PATH, Python with requests, Edge, Microsoft Print to PDF, the built backend JAR and installed frontend dependencies. Inspect `tests/local_copy_quota.py` before running it. It creates disposable MySQL data. Some helper scripts expect environment supplied by this harness. Never point a fault drill at a shared installation.

~~~powershell
Set-Location '.\i think project'
python tests/local_copy_quota.py
python tests/local_copy_quota.py --workflow
~~~

| Evidence to gather | Where to look |
|---|---|
| Regression and authorization tests | src/test, target/surefire-reports |
| Concurrent last-copy claims, lifecycle and device failures | tests/local_copy_quota.py and local_device_workflow.py |
| Agent interrupted after release, service handling | tests/agent_restart.py and service_host.py |
| Restoration, configuration and mail drills | tests/local_restore_drill.py, startup_security.py and smtp_drill.py |
| Browser interactions, responsive views | printshare frontend/tests/local-workflow.cjs and screens.cjs |
| CI commands and release checks | .github/workflows/verify.yml and tools/ |

Before merging a change check cross-account denial, wrong shop preview, revoked device, expired policy, malformed upload, stale claim, duplicate acknowledgement and cleanup after restart. For UI work verify mobile, keyboard and separate browser sessions. Record command, commit, environment and observed result. A local SMTP drill does not establish provider delivery.

### Operations and handover

- [Windows runbook](../Reference/WINDOWS_RUNBOOK.md) covers machine-specific procedures. [Container guide](../Reference/DOCKER.md) and [release instructions](../Reference/RELEASE.md) cover packaging and rollout. Do not expose Vite, the virtual test mode or a local password-only admin to the public internet.
- For a real queue use the HTTPS origin and service installer, protect the enrollment credential under the intended service identity, then test queue discovery, reboot, revocation, network interruption and actual physical output. A console virtual run does not establish any of those results.
- Review `ops/backup.py`, `backup_gpg.py` and `restore.py` before handling archives. Coordinate a consistent database and encrypted file snapshot. Store recoverable key material separately under controlled access. Restore into an isolated destination, prevent live device polling, check decryption with authorized synthetic data and validate cleanup before relying on the backup.
- Before rotating a master key inventory key versions, back up and test recovery, retain old key access through rewrapping and verify both current and restored data before retirement. Replacing an environment value alone is unsafe.
- Keep credentials, printer pairing material, customer documents, local logs and private screenshots out of Git. Check `git status --short` and the staged diff. Preserve applied migrations and paper-evidence.

**Verification boundary** — [the run guide](03%20Run%20and%20demo.md) records this session's live checks. The commands in this chapter are for regression work. Full test suites, clean installation, backup restoration, Windows service reboot, real SMTP, physical printing, security scans and public deployment were NOT VERIFIED in this documentation session.
