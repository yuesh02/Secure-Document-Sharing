# PrintShare release audit · 25 December 2026

Baseline 44599bc, branch codex/printshare-release-readiness. Release blocked. PRINTSHARE_STATUS_REPORT.md predates b3706c9 and the portal redesign. Current source takes precedence. Done means implemented for the stated scope. Partial means something material is still needed. Missing means no matching implementation found. Runtime evidence is listed separately. All other runtime behavior is NOT VERIFIED.

## Safety and scope

| Requirement | Status | Evidence and remaining work |
|---|---|---|
| Branch, current work, exclusions | Done | Kept the pending Inter dependency and lockfile. Blanked credential assignments in the backend environment template. Expanded ignore rules and untracked the Postman PDF without deleting it locally. No tracked ignored files remain. History still contains earlier values and the PDF. Treat any reused credentials as exposed and rotate before release. A comprehensive historical secret scan is NOT VERIFIED. |
| Spring Boot monolith, React, MySQL, Windows agent | Done | Backend pom, frontend package manifest, MySQL migrations, PrintAgent and PowerShell launcher. |
| PDF only, no extra services | Partial | compose.yaml and converter include an optional conversion path. Exclude it from release and limit new uploads to PDF while preserving existing data. |
| No production demo paths, embedded credentials or dead controls | Partial | DemoSeeder is profile gated. PrintAgent has a Microsoft Print to PDF output path. Keep synthetic queues isolated to tests and prevent production file output. Exhaustive control and configuration checks NOT VERIFIED. |
| Approved shop, limited copies, expiry and deletion without browser download | Partial | AccessService, AccessPolicyRepository, DeviceJobs and CleanupService implement the core path. A shop browser can receive a permitted preview image. The enrolled workstation processes plaintext in memory. A compromised workstation or virtual queue can retain output. Require managed queues and document this trust boundary. |

## Phase 1 · known problems

| Requirement | Status | Evidence and remaining work |
|---|---|---|
| Admin document list | Done | AdminDashboardService sorts by uploadedAt. Check the returned document in local_device_workflow.py. |
| Owner audit history | Done | AuditQueryService scopes history to the authenticated owner. The workflow checks a second account gets no records. |
| Chosen shop preview | Done | AccessService.shopPreview and previewAuthorizations require owner opt-in and a matching grant or approved request. Test wrong shop, pending and disabled cases. |
| Revoked, expired and abandoned uploads | Done | CleanupJob and CleanupService retire new temporary uploads including those abandoned for 24 hours. Preserve legacy retention and unresolved deliveries. Key removal and queued file deletion are distinct. Crash recovery belongs in Phase 2. |
| Mandatory production MFA and secrets | Partial | AccountSecurity warns and permits password-only login without TOTP. Individual key validation exists. Missing a comprehensive production startup gate against absent, example or demo configuration. |

## Phase 2 · server

| Requirement | Status | Evidence and remaining work |
|---|---|---|
| Explicit policy and job transitions | Partial | DeviceJobs stores queued, claimed, spooled and review states. Policy eligibility is derived across expiry, revocation and quota checks. Specify legal transitions and enforce them transactionally. |
| Upload and approval retries | Partial | DocumentService writes storage before transaction completion. Add request deduplication, orphan reconciliation and repeatable decision results. |
| Dispatch, callbacks, cleanup under concurrency and restart | Partial | Conditional quota updates, existing dispatch lookup, repeated acknowledgements and deletion retries exist. Exercise crash boundaries between each durable write, including lost responses. |
| No automatic reprint on ambiguity | Done | Agent journal and DeviceJobs hold uncertain deliveries for review. Replacement requires new authorization. Preserve this invariant in failure tests. |
| Role and ownership on every endpoint | Partial | SecurityConfig, service checks and device authentication cover key paths. Verify every route against foreign IDs, inactive shops, revoked devices and unauthenticated requests. |
| Validation, malformed and oversized PDFs | Partial | Upload limits and PDFBox parsing exist. Check corrupt, encrypted and resource-intensive PDFs with bounded processing and predictable errors. |
| Rate limits | Partial | RateLimitFilter and in-memory counters plus credential checks. Verify coverage and restart behavior. |
| Pagination | Partial | Paged lists coexist with capped recent results. Ensure older jobs and receipts remain reachable. |
| Error contract | Partial | GlobalExceptionHandler provides structured errors. Verify equivalent filter, multipart and authentication failures. |
| Verification and reset | Partial | Existing mail paths use Resend and verification is configurable. Configurable SMTP transport is Missing. Confirm delivery with a real test mailbox. |
| Account and data deletion | Partial | Document deletion exists. Account erasure is Missing. Define treatment of pending jobs, retained evidence and restored backups. |
| Log retention | Missing | No documented enforcement period found. Agree a period and implement purge and tests. |
| Key separation, backup and rotation | Partial | EnvironmentKeyProvider separates master material from encrypted files and wrapped database keys. KeyRotationService and ops backup tools exist. Verify independent key recovery and rotation across restored backups. |
| Replaceable storage and keys | Partial | KeyProvider exists. FileStorageService is concrete. Introduce a storage boundary and contract tests. |
| One migration path | Partial | db/migration and db/shared-local have separate histories. Rehearse convergence on disposable copies without editing applied migrations. |
| Health, monitoring, alerts | Partial | /ready and proxied /healthz exist. Failed-job and cleanup backlog alerts are Missing. Test outage detection and recovery. |
| Safe logging | Partial | GlobalExceptionHandler and cleanup log exceptions. Check nested causes, paths and request data with synthetic secret markers. |

## Phase 3 · workstation

| Requirement | Status | Evidence and remaining work |
|---|---|---|
| Installer and reboot startup | Partial | Install-Agent.ps1 creates a sign-in shortcut. Windows service is Missing. Test the service identity, queue access and boot before login. |
| Short-lived single-use pairing | Missing | DeviceJobs.register issues a persistent credential directly. Add expiring atomic redemption with replay rejection. |
| Admin revocation | Done | DeviceJobs and admin device controls support revocation. Verify a running installed service loses access. |
| HTTPS and protected credential | Partial | PrintAgent permits loopback HTTP. Windows SecureString export is user-bound. Enforce production TLS and protect credentials under the service identity. |
| Network, printer, power and temporary file recovery | Partial | Poll retries, signed jobs, journal and in-memory PDF processing exist. Test power loss around spool acceptance, offline printers, leftover output and journal recovery. |
| Status and supported copies, colour, duplex, ranges | Partial | Heartbeat indicates agent activity. PrintSettings checks attributes and page ranges after claim. Copies have numeric bounds. Advertise actual queue capabilities and validate before consuming quota. |

## Phase 4 · portals

| Requirement | Status | Evidence and remaining work |
|---|---|---|
| Consistent design and approval | Partial | Current React and Tailwind pages provide a baseline. Present one responsive PrintSetup screen and wait for approval before applying changes elsewhere. |
| User upload through receipt | Partial | PrintSetup, MyDocuments, PendingApprovals and AuditHistory exist. Preserve manual and exact approval. Verify recovery after refresh, expiry and delayed deletion. |
| Shop scan through result | Partial | ScanToken, ShopRequests and ShopApprovedJobs exist. Reduce repeated settings entry and distinguish queued, submitted and uncertain results. |
| Admin approvals, devices, reviews, documents and audit | Partial | AdminDashboard, Users, PrintShops, DeliveryReview and ProjectPages cover operations. Complete pairing and verify all destructive actions and failures. |
| Loading, empty, error, success, mobile and keyboard | Partial | Existing responsive layouts and browser checks cover selected cases. Verify all screens, focus return, keyboard-only completion and narrow layouts. |
| Draft privacy and terms pages | Missing | Draft against actual processing and retention for owner review. |

## Phase 5 · release

| Requirement | Status | Evidence and remaining work |
|---|---|---|
| Separate dev, staging and production | Partial | Environment overrides and demo settings exist. Establish isolated validated profiles and credentials. |
| Backend and frontend containers | Done | Both Dockerfiles and Compose exist. Container builds and runtime NOT VERIFIED. |
| HTTPS | Partial | Caddyfile disables automatic HTTPS and DOCKER.md assumes upstream termination. Verify TLS, forwarding and secure cookies on the approved host. |
| CI builds, tests and dependency scans | Partial | verify.yml runs Maven verify and npm install, lint and build. Dependency scanning and Windows integration gates are Missing. Hosted CI NOT VERIFIED. |
| Deployment, rollback, backup and restore | Partial | DOCKER.md, WINDOWS_RUNBOOK.md and ops scripts exist. Rehearse a documented rollback including schema and key compatibility in a clean environment. |
| Staging | Missing | No deployment in this phase. Obtain explicit provider and cost approval first. |

## Execution plan and release gates

Proceed in numerical order with a tested commit, real output and an approval stop after each phase. Keep earlier fixes unless regression tests fail.

1. Run the four existing regression paths and implement the production startup gate. Test valid MFA, missing and invalid codes, unset credentials, demo profiles and placeholder values.
2. Secure the job lifecycle first, then authorization and input boundaries, storage and migrations, SMTP, erasure, retention and monitoring. Request SMTP details before delivery tests. Exercise real MySQL races and cross-account failures.
3. Install the service, pair, revoke and recover under fault injection. Request a managed Windows machine and physical printer for the paper test.
4. Obtain sample approval, finish the three flows and review drafts. Test browser states, keyboard and mobile with real API responses.
5. Build isolated release images, scan dependencies and run clean install, rollback and restore drills. Request provider, cost and domain approval before staging. Block release until the installed physical print, full test matrix and security review pass.

## Verification record

Fresh Git archive of 44599bc on the existing development machine, using installed tools and disposable databases. Later changes limited to this report and ignoring device credential XML. Git check-ignore matched device-test.xml, .env, .local/test.pdf, backups/database.sql and the review archive. git ls-files -ci --exclude-standard returned no entries. Local PDF presence returned True.

Backend mvn -B package, frontend npm.cmd ci --no-audit --no-fund --fetch-retries=0, npm.cmd run lint and npm.cmd run build all exited 0. Selected output follows.

~~~
[INFO] Tests run: 49, Failures: 0, Errors: 0, Skipped: 0
[INFO] BUILD SUCCESS
added 190 packages in 18s
> eslint .
✓ built in 9.16s
~~~

Warnings included dynamic Byte Buddy loading and Java class sharing. Vite reported Tailwind plugin timing. No dependency scan was performed.

python -u tests/agent_restart.py and python -u tests/local_restore_drill.py exited 0. The first uses a test server. The second compares encrypted file hashes, signs in and opens the restored PDF using the drill keys.

~~~
Both restart states acknowledged before polling. No document payload supplied or reprinted.
Encrypted backup restored into an empty database; restored account authenticated and its protected document opened.
~~~

The following checks use python -u tests/local_copy_quota.py --workflow. The race runs conditional SQL on real MySQL, not 24 browser sessions. The Windows queue is virtual.

Exit 0. Output follows.

~~~
Both migration histories applied. 24 concurrent two-copy updates: 1 accepted, 23 rejected, 2 copies consumed.
Standard Commons Logging discovery in action with spring-jcl: please remove commons-logging.jar from classpath in order to avoid potential conflicts
Owner version preview passed. Shop and unrelated owner denied.
Admin documents and owner-only audit passed.
Verified default, unassigned and other shop denial, chosen shop PNG and opt-out.
PDF upload, job dispatch, one-time device delivery, spool callback and output PDF passed. 347093
Owner receipt confirmed closed access, zero remaining copies and completed cleanup
Mixed policy rejected, failed delivery reconciled exactly once, device and account sessions revoked.
Revoked, expired and abandoned uploads deleted with files and keys.
Keyboard menu and device dialogs passed.
Administrator approved registered shop in browser
Camera decoding passed using the actual policy QR and a synthetic video stream
Shop dispatched the job approved by its owner to the enrolled workstation.
Advance shop selector loaded
Exact two-copy authorization, manual code and permitted preview passed.
Admin resolution dialog, document list and owner audit rendered in browser.
Verified admin MFA disabled startup warning.
~~~

| Definition of done | Status | Evidence |
|---|---|---|
| Unit, integration and end-to-end | Partial | Existing suites passed including selected failures, concurrency and cross-account cases. Full failure and permissions matrix NOT VERIFIED. |
| Clean installation | Missing | Fresh checkout on a configured machine only. Clean host NOT VERIFIED. |
| Physical print via installed service | Missing | NOT VERIFIED. Virtual spool only. |
| Restore a backup | Done | Disposable encrypted restore passed. Independent production key recovery NOT VERIFIED. |
| No critical or high issues | Missing | NOT VERIFIED. Production MFA gap remains. No security clearance. |
