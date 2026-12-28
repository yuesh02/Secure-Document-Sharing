# Code index

This inventory comes from the included source snapshot. Open the extracted project root in an editor. Use Ctrl+P to open a filename. Java classes below live under `i think project/src/main/java/com/secureprint/`. The method names are navigation hints, not a complete API specification. Constructors and private helpers are omitted. The application starts at `SecurePrintApplication.java`.

## agent / Windows printing, capability checks and job authentication

- `JobSignature` — sign, valid
- `PrintAgent` — main
- `PrintSettings` — normalize, attributes
- `PrinterProfile` — unavailable, encoded, from, accepts, inspect
- `VirtualPages` — getNumberOfPages, getPageFormat, getPrintable

## config / Runtime and framework configuration

- `AdminSeeder`
- `DemoSeeder` — run, getName, getOriginalFilename, getContentType, isEmpty, getSize, getBytes, getInputStream, transferTo
- `MigrationConfig`
- `RotationConfig`
- `SecurityConfig`
- `TimeConfig`

## controller / HTTP entry points

- `AccessController` — preview, print
- `AccountController` — sendVerify, sendReset, verify, reset
- `AccountDeletionController` — erase
- `AdminAuditController` — search
- `AdminController` — update, users, documents, stats
- `AuditController` — ownerAudit, documentAudit
- `AuthController`
- `DeviceController` — register, revoke, devices, review, resolve, recent, dispatch, pair, status, claim, result
- `DocumentController` — upload, list, get, delete
- `ExactPrintController` — receipts, directory, authorize
- `OperationsController` — health
- `OwnerDashboardController` — summary, history
- `OwnerRequestController` — pending
- `PolicyController` — create, get, qr, previewSetting, revoke
- `ReadinessController` — ready
- `RequestController` — create, get, mineFiltered, approve, reject
- `VersionController` — versions, content

## dto / Input and output shapes

- `ActionRequestPageResponse`
- `ActionRequestResponse`
- `AdminDocumentResponse`
- `AuditLogResponse`
- `AuditPageResponse`
- `AuthResponse`
- `CreateRequest`
- `DashboardStatsResponse`
- `DecisionRequest`
- `DocumentPageResponse`
- `DocumentResponse`
- `DocumentSummaryResponse`
- `LoginRequest`
- `PageResponse` — of
- `PolicyRequest`
- `PolicyResponse`
- `ReleasedDocument`
- `SignupRequest`
- `StatusUpdateRequest`
- `TokenRequest`
- `UserResponse`
- `VersionResponse`

## entity / Database records and state names

- `AccessPolicy` — setManualCredential, getManualCiphertext, isShopPreview, setShopPreview, getId, getDocument, getToken, getTokenHash, getTokenCiphertext, setCredentialMaterial, getMaxPrintCount, getCurrentPrintCount, getMaxEditCount, getCurrentEditCount, getExpiryTimestamp, isRevoked, getActions, revoke
- `ActionRequest` — getSettings, getCopies, bindPrinter, getAuthorizedDevice, getAuthorizedPrinter, getAuthorizedVersion, matchesContent, contentDigest, getId, getDocument, getPolicy, getType, getRequestedBy, getStatus, getTransactionId, getRequestedAt, getDecidedAt, getReleasedAt, getPendingVersion, setPendingVersion, setStatus, setDecisionNote, setDecidedAt, setTransactionId, setReleasedAt
- `AuditAction`
- `AuditLog` — getId, getActor, getDocument, getAction, getStatus, getDetails, getTimestamp
- `AuditStatus`
- `Document` — isTemporaryPrint, getId, getOwner, getFilename, getContentType, getSizeBytes, getUploadedAt, isDeleted, getDeletedAt, markDeleted
- `DocumentKey` — getId, isNew, getDocumentId, getWrappedKey, getKeyVersion, rewrap
- `DocumentVersion` — getId, getEncryptedPath, getStatus, getDocument, getVersionNumber, getChangeNote, getCreatedAt, setStatus, setEditedBy, setChangeNote
- `PolicyAction`
- `RequestStatus`
- `RequestType`
- `Role`
- `User` — isEmailVerified, getSessionVersion, getId, getName, getEmail, getPasswordHash, getRole, getStatus, getCreatedAt, setStatus
- `UserStatus`
- `VersionStatus`

## exception / Failures and error messages

- `ConflictException`
- `ErrorCode`
- `GlobalExceptionHandler`
- `PolicyViolationException` — getCode
- `UnauthorizedException`

## repository / Queries and database updates

- `AccessPolicyRepository`
- `ActionRequestRepository`
- `AuditLogRepository`
- `DocumentKeyRepository`
- `DocumentRepository`
- `DocumentVersionRepository`
- `UserRepository`

## scheduler / Scheduled work

- `CleanupJob` — run

## security / Authentication, sessions and keys

- `AccountSecurity` — accepts, onSignup, request, confirm
- `CredentialAttemptService` — isLocked, recordFailure, recordSuccess
- `CredentialHasher` — hash, matches
- `DatabaseRateLimiter` — tryAcquire
- `EnvironmentKeyProvider` — currentVersion, currentKey, key
- `InMemoryRateLimiter` — tryAcquire
- `JwtAuthFilter`
- `JwtService` — issue, parse, lifetimeSeconds
- `KeyProvider`
- `RateLimitFilter`
- `RateLimiter`
- `RefreshSessions` — start, rotate, revokeAll, revoke, expire
- `StartupSecurity` — initialize

## service / Workflow rules and database operations

- `AccessService` — release, shopPreview
- `AdminDashboardService` — users, documents, stats
- `AdminService` — updateStatus
- `AuditQueryService` — history, forOwner, search
- `AuditService` — record, recordRejected, recordSystem
- `AuthService` — signup, login
- `BlobDeletionWorker` — drain
- `BlobStorage`
- `CleanupService` — cleanupCandidate, isExpiredOrExhausted, logFailure
- `CryptoService` — generateKey, wrapKey, unwrapKey, currentKeyVersion, rewrapKey, protectCredential, unprotectCredential, encrypt, decrypt
- `DashboardService` — summary, history
- `DeviceJobs` — register, pair, status, requireSupport, expirePairings, revoke, devices, queue, claim, recent, awaitingReview, reconcile, finish
- `DocumentService` — upload, list, get, delete
- `FileStorageService` — store, read, delete
- `KeyRotationService` — rewrapAll
- `OfficeConversion`
- `OperationsMonitor` — snapshot, check
- `PolicyGuard` — state, check
- `PolicyService` — create, get, revoke, resolveToken, qr, generateAccessToken, changePreview
- `PrintableDocument`
- `RequestService` — create, get, mine, pendingForOwner, approve, reject
- `RetryService` — upload, create
- `UploadJournal` — reserve, attach, recover
- `VersionService` — versions, content
- `WatermarkService` — apply

## Frontend

Under `printshare frontend/src/`

- `App.jsx`
- `api/axios.js`
- `api/useData.js`
- `assets/hero.png`
- `assets/react.svg`
- `assets/vite.svg`
- `components/DocumentPreview.jsx`
- `components/Job.jsx`
- `components/Overview.jsx`
- `components/PrintSettings.jsx`
- `components/ProtectedRoute.jsx`
- `components/UI.jsx`
- `context/AuthContext.jsx`
- `context/useAuth.js`
- `index.css`
- `layouts/DashboardLayout.jsx`
- `main.jsx`
- `pages/Legal.jsx`
- `pages/ProjectPages.jsx`
- `pages/admin/AdminDashboard.jsx`
- `pages/admin/DeliveryReview.jsx`
- `pages/admin/PrintShops.jsx`
- `pages/admin/Users.jsx`
- `pages/auth/AccountRecovery.jsx`
- `pages/auth/Login.jsx`
- `pages/auth/Register.jsx`
- `pages/shop/QrScanner.jsx`
- `pages/shop/ScanToken.jsx`
- `pages/shop/ShopApprovedJobs.jsx`
- `pages/shop/ShopDashboard.jsx`
- `pages/shop/ShopRequests.jsx`
- `pages/user/AuditHistory.jsx`
- `pages/user/MyDocuments.jsx`
- `pages/user/PendingApprovals.jsx`
- `pages/user/PrintSetup.jsx`
- `pages/user/UserDashboard.jsx`

## Java tests

Under `i think project/src/test/java/com/secureprint/`

- `agent/PrinterProfileTest.java`
- `controller/AuditSecurityTest.java`
- `controller/DashboardSecurityTest.java`
- `controller/DocumentControllerSecurityTest.java`
- `controller/PolicyControllerSecurityTest.java`
- `controller/PolicyJsonTest.java`
- `controller/ReadinessTest.java`
- `controller/RequestSecurityTest.java`
- `security/AccountSecurityTest.java`
- `security/AdminMfaTest.java`
- `security/CredentialHasherTest.java`
- `security/EndpointAuthorizationTest.java`
- `security/JwtServiceTest.java`
- `security/StartupSecurityTest.java`
- `service/AdminDashboardServiceTest.java`
- `service/AdminServiceTest.java`
- `service/AuditCoverageTest.java`
- `service/AuditQueryServiceTest.java`
- `service/AuthServiceTest.java`
- `service/CleanupServiceTest.java`
- `service/CryptoServiceTest.java`
- `service/DocumentServiceTest.java`
- `service/FileStorageServiceTest.java`
- `service/KeyRotationServiceTest.java`
- `service/PolicyGuardTest.java`
- `service/PolicyServiceTest.java`
- `service/WatermarkServiceTest.java`

## Windows and database drills

Under `i think project/tests/`

- `ServiceTest.cs`
- `agent_restart.py`
- `local_copy_quota.py`
- `local_device_workflow.py`
- `local_restore_drill.py`
- `service_host.py`
- `smtp_drill.py`
- `startup_security.py`

## Browser checks

Under `printshare frontend/tests/`

- `local-workflow.cjs`
- `screens.cjs`

## Schema migrations

Under `i think project/src/main/resources/db/`

- `common/V17__durable_operations.sql`
- `common/V18__workstation_pairing.sql`
- `migration/V10__temporary_print_retention.sql`
- `migration/V11__requested_copies.sql`
- `migration/V12__bound_print_authorization.sql`
- `migration/V13__exact_print_grant.sql`
- `migration/V14__manual_code_and_heartbeat.sql`
- `migration/V15__approved_settings.sql`
- `migration/V16__shop_preview.sql`
- `migration/V1__foundation.sql`
- `migration/V2__credential_material.sql`
- `migration/V3__credential_attempts.sql`
- `migration/V4__document_key_versions.sql`
- `migration/V5__namespace_application_tables.sql`
- `migration/V6__refresh_sessions.sql`
- `migration/V7__device_jobs.sql`
- `migration/V8__durable_cleanup.sql`
- `migration/V9__account_security.sql`
- `shared-local/V10__manual_code_and_heartbeat.sql`
- `shared-local/V11__approved_settings.sql`
- `shared-local/V12__shop_preview.sql`
- `shared-local/V1__secure_print_local_tables.sql`
- `shared-local/V2__refresh_sessions.sql`
- `shared-local/V3__device_jobs.sql`
- `shared-local/V4__durable_cleanup.sql`
- `shared-local/V5__account_security.sql`
- `shared-local/V6__temporary_print_retention.sql`
- `shared-local/V7__requested_copies.sql`
- `shared-local/V8__bound_print_authorization.sql`
- `shared-local/V9__exact_print_grant.sql`

## Utilities

Under `tools/`

- `Show-Printer.ps1`
- `check-release.py`
- `compose-smoke.py`
- `init-compose.py`
- `printer_display.html`
- `printer_display.py`
- `stack.py`

## Further reading

The Reference folder includes prior release, security, Windows and API notes. They are historical context and may describe older setups. Prefer Run and demo for this walkthrough and the current source for exact behavior. The source ZIP also includes the original project reports, paper evidence and migrations. This archive contains 308 files from the local working tree based on 85a72f0, including local documentation and printer-display additions. It excludes Git history, downloaded libraries, built binaries and private runtime state.
