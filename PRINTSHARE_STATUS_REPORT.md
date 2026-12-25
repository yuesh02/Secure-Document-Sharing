# PrintShare | Independent local status report
25 December 2026 • Windows 11 • working directory based on Git 5ba95c0, including local changes

**Decision: demonstrate the tested PDF path with synthetic documents. Hold public release.** A user can send a PDF to an approved shop without giving the shop browser the original file. The Windows agent produced a PDF through the virtual queue. The administrator's document list failed repeatedly. A completed print here means the queue accepted the job. Physical output is NOT VERIFIED.

### 1. Structure and startup

The two main folders are separate applications. The Java application also supplies the background agent. The tree lists project directories, omitting dependencies, target, build, dist, Git internals, generated caches, private runtime files and document storage contents.

```text
secure print projj/
  .github/
    modernize/
      .runtime/
        agent-hooks/
      java-upgrade/
        hooks/
          scripts/
    workflows/
  i think project/
    .github/
      modernize/
        java-upgrade/
          hooks/
            scripts/
      workflows/
    .vscode/
    converter/
    docs/
      diagrams/
      evaluation/
      security/
    ops/
    paper-evidence/
    src/
      main/
        java/
          com/
            secureprint/
              agent/
              config/
              controller/
              dto/
              entity/
              exception/
              repository/
              scheduler/
              security/
              service/
        resources/
          db/
            migration/
            shared-local/
      test/
        java/
          com/
            secureprint/
              controller/
              security/
              service/
    tests/
  printshare frontend/
    public/
    secure-print/
    src/
      api/
      assets/
      components/
      config/
      context/
      layouts/
      pages/
        admin/
        auth/
        shop/
        user/
    tests/
  tools/
```

Observed environment and HTTP health (the last two numbers are status codes):
```
java version "21.0.7" 2025-04-15 LTS
Java(TM) SE Runtime Environment (build 21.0.7+8-LTS-245)
Java HotSpot(TM) 64-Bit Server VM (build 21.0.7+8-LTS-245, mixed mode, sharing)
Apache Maven 3.9.12 (848fbb4bf2d427b72bdb2471c22fced7ebd9a7a1)
Maven home: C:\Program Files\Apache\Maven
Java version: 21.0.7, vendor: Oracle Corporation, runtime: C:\Program Files\Java\jdk-21
Default locale: en_US, platform encoding: UTF-8
OS name: "windows 11", version: "10.0", arch: "amd64", family: "windows"
v22.20.0
10.9.3
C:\Program Files\MySQL\MySQL Server 9.4\bin\mysql.exe  Ver 9.4.0 for Win64 on x86_64 (MySQL Community Server - GPL)
C:\Program Files\MySQL\MySQL Server 9.4\bin\mysqld.exe  Ver 9.4.0 for Win64 on x86_64 (MySQL Community Server - GPL)
Python 3.11.0
login 200
 ready 204
```

Spring Boot 3.3.5, Java target 17, Maven JAR secure-print 0.0.1-SNAPSHOT, Spring Security, JPA, Flyway, MySQL, PDFBox. Installed browser packages from node_modules manifests:

@tailwindcss/vite 4.3.5, axios 1.21.1, html5-qrcode 2.3.8, lucide-react 1.73.0, qrcode.react 4.2.0, react 19.3.1, react-dom 19.3.1, react-router-dom 7.18.5, react-toastify 11.2.0, tailwindcss 4.3.5, @eslint/js 10.0.1, @types/react 19.3.0, @types/react-dom 19.3.0, @vitejs/plugin-react 6.3.0, eslint 10.15.0, eslint-plugin-react-hooks 7.1.1, eslint-plugin-react-refresh 0.5.8, globals 17.14.0, playwright-core 1.65.1, vite 8.3.8

React uses Tailwind CSS, custom components, Lucide icons and Toastify. Vite serves the development client. The browser tests use Playwright Core. The Windows demo uses Microsoft Print to PDF. Optional converter and cloud infrastructure versions are NOT VERIFIED.

#### Exact PowerShell commands for the configured PC
Use a fresh terminal for each service. Stop existing copies before restarting. This PC needs its existing secure_print database, local secrets, matching encryption keys and enrolled device. Startup can run migrations. Do not substitute new keys for existing data. Installation on a clean computer is NOT VERIFIED.

```powershell
# 1. API
Set-Location 'C:\Users\yujesh\Desktop\secure print projj\i think project'
Get-Service -Name 'MySQL*'
if (!$env:DB_USERNAME -and !$env:DB_USER) { $env:DB_USERNAME = Read-Host 'MySQL user' }
if (!$env:DB_PASSWORD) { $env:DB_PASSWORD = [Net.NetworkCredential]::new('', (Read-Host 'MySQL password' -AsSecureString)).Password }
mvn -B package
if ($LASTEXITCODE -ne 0) { throw 'Build failed' }
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Start-Local.ps1 -VerifiedJar target/secure-print-0.0.1-SNAPSHOT.jar

# 2. Web portal
Set-Location 'C:\Users\yujesh\Desktop\secure print projj\printshare frontend'
if (!(Test-Path node_modules)) { npm.cmd ci }
npm.cmd run dev -- --host 127.0.0.1

# 3. Enrolled demo agent on this Windows account
Set-Location 'C:\Users\yujesh\Desktop\secure print projj\i think project'
Get-Printer -Name 'Microsoft Print to PDF'
$env:SECURE_PRINT_API_URL = 'http://localhost:8080'
$env:SECURE_PRINT_DEVICE_SECRET = [Net.NetworkCredential]::new('', (Import-Clixml '.\.local\demo-printer-secret.xml')).Password
$env:SECURE_PRINT_PDF_OUTPUT = [IO.Directory]::CreateDirectory((Join-Path $PWD '.local\demo-printer-output')).FullName
java '-Dloader.main=com.secureprint.agent.PrintAgent' -cp 'target/secure-print-0.0.1-SNAPSHOT.jar' org.springframework.boot.loader.launch.PropertiesLauncher 'Microsoft Print to PDF'

# 4. Health
curl.exe -i http://localhost:8080/ready
curl.exe -I http://localhost:3000/login
```
Use http://localhost:3000/login in separate browser profiles per role. Stop foreground services with Ctrl+C after jobs finish. The health checks reached existing local listeners. The end-to-end checks separately launched the packaged API, MySQL, Vite, browser and agent on disposable data and temporary ports. The existing listeners' exact build identity is NOT VERIFIED.

### 2. Builds and tests

From the repository root, reproduce the standard checks with installed dependencies, MySQL command-line tools on PATH, Python requests, Edge, a working PDF queue and GPG or Ubuntu WSL for the restore drill.

```powershell
Push-Location 'i think project'
mvn package
$env:PRINTSHARE_TEST_JAR=(Resolve-Path target/secure-print-0.0.1-SNAPSHOT.jar).Path
python tests/agent_restart.py
python tests/local_restore_drill.py
Pop-Location
Push-Location 'printshare frontend'
npm.cmd run build
npm.cmd run lint
Pop-Location
python 'i think project/tests/local_copy_quota.py' --workflow
```

The last command invokes local_device_workflow.py and tests/local-workflow.cjs. The frontend package defines no npm test command. I also sent extra HTTP requests against disposable servers, including one configured with a five-second token lifetime. The Maven invocation included a project.build.directory override pointing to .local-review/build. Maven still wrote to target. This was an incremental package run. Clean rebuild, fresh npm install and hosted CI are NOT VERIFIED.

#### Captured Maven output, selected lines
```
[INFO] Nothing to compile - all classes are up to date.
[INFO] Nothing to compile - all classes are up to date.
WARNING: A Java agent has been loaded dynamically (C:\Users\yujesh\.m2\repository\net\bytebuddy\byte-buddy-agent\1.14.19\byte-buddy-agent-1.14.19.jar)
WARNING: If a serviceability tool is in use, please run with -XX:+EnableDynamicAgentLoading to hide this warning
WARNING: If a serviceability tool is not in use, please run with -Djdk.instrument.traceUsage for more information
WARNING: Dynamic loading of agents will be disallowed by default in a future release
Java HotSpot(TM) 64-Bit Server VM warning: Sharing is only supported for boot loader classes because bootstrap classpath has been appended
11:36:42.620 [main] WARN org.apache.fontbox.ttf.CmapSubtable -- Format 14 cmap table is not supported and will be ignored
[INFO] Tests run: 51, Failures: 0, Errors: 0, Skipped: 0
[INFO] --- spring-boot:3.3.5:repackage (repackage) @ secure-print ---
[INFO] BUILD SUCCESS
[INFO] Total time:  15.456 s
[INFO] Finished at: 2026-12-25T11:36:44+05:30
```
#### Frontend build and lint
The build produced the files below. ESLint completed without reporting errors or warnings.
```
> secure-print-frontend@0.0.0 build
> vite build

vite v8.3.8 building client environment for production...
transforming...
✓ 2204 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                   0.48 kB │ gzip:   0.31 kB
dist/assets/index-C6qADhXt.css   33.92 kB │ gzip:   7.03 kB
dist/assets/index-BtqGnIcz.js   820.56 kB │ gzip: 241.60 kB

[plugin builtin:vite-reporter] 
(!) Some chunks are larger than 500 kB after minification. Consider:
- Using dynamic import() to code-split the application
- Use build.rolldownOptions.output.codeSplitting to improve chunking: https://rolldown.rs/reference/OutputOptions.codeSplitting
- Adjust chunk size limit for this warning via build.chunkSizeWarningLimit.
✓ built in 1.43s
npm notice
npm notice New major version of npm available! 10.9.3 -> 12.2.3
npm notice Changelog: https://github.com/npm/cli/releases/tag/v12.2.3
npm notice To update run: npm install -g npm@12.2.3
npm notice
> secure-print-frontend@0.0.0 lint
> eslint .
```
#### Disposable database, agent, browser and extra HTTP checks
```
Both migration histories applied. 24 concurrent two-copy updates: 1 accepted, 23 rejected, 2 copies consumed.
Standard Commons Logging discovery in action with spring-jcl: please remove commons-logging.jar from classpath in order to avoid potential conflicts
Verified default denial, opt-in PNG and denial after opt-out.
PDF upload, job dispatch, one-time device delivery, spool callback and output PDF passed. 347255
Owner receipt confirmed closed access, zero remaining copies and completed cleanup
Mixed policy rejected, failed delivery reconciled exactly once, device and account sessions revoked.
Administrator approved registered shop in browser
Camera decoding passed using the actual policy QR and a synthetic video stream
Shop dispatched the job approved by its owner to the enrolled workstation.
login empty email 400
login empty password 400
login wrong password 401
login wrong email 401
login blank MFA 200
login arbitrary MFA 200
login long MFA 400
signup ADMIN 403
login ADMIN 401
signup USER 201
login USER 200
signup PRINT_SHOP 201
login PRINT_SHOP 401
user GET /admin/users 403
admin GET /admin/users 200
anonymous GET /admin/users 401
user /audit 500
user /documents/summary 200
user /owners/me/print-receipts 200
user /owners/me/requests 200
user /documents 200
user /print-directory 200
user /owners/me/pending-requests 200
```
The 24-way test runs the quota SQL on one synthetic row. It does not measure full HTTP throughput. The browser portion exercises shop registration/approval and QR dispatch. The separate agent test verifies a virtual output file.

#### Restart and recovery
First restart attempt failed before the test could run. The retry used PRINTSHARE_TEST_JAR as above. The fixture deliberately refuses the next claim with 401.
```
KeyError: 'PRINTSHARE_TEST_JAR'
127.0.0.1 - - [25/Dec/2026 11:37:57] "POST /agent/jobs/0853139b-a64c-480f-8c37-4febaf917804/result HTTP/1.1" 204 -
127.0.0.1 - - [25/Dec/2026 11:37:57] "POST /agent/claim HTTP/1.1" 401 -
127.0.0.1 - - [25/Dec/2026 11:38:00] "POST /agent/jobs/7a5ffbe9-e979-46d9-bdaf-13f8f6055bf3/result HTTP/1.1" 204 -
127.0.0.1 - - [25/Dec/2026 11:38:00] "POST /agent/claim HTTP/1.1" 401 -
Both restart states acknowledged before polling. No document payload supplied or reprinted.
gpg: checking the trustdb
gpg: marginals needed: 3  completes needed: 1  trust model: pgp
gpg: depth: 0  valid:   1  signed:   0  trust: 0-, 0q, 0n, 0m, 0f, 1u
gpg: next trustdb check due at 2026-12-26
gpg: encrypted with rsa2048 key, ID B42E6925DA9CD74B, created 2026-12-25
      "Drill <drill@example.test>"
gpg: encrypted with rsa2048 key, ID B42E6925DA9CD74B, created 2026-12-25
      "Drill <drill@example.test>"
Restored. Supply independently escrowed wrapping keys, then verify a document release before cutover.
Encrypted backup restored into an empty database; restored account authenticated and its protected document opened.
```
The restore used a private database and synthetic document. Off-site backups, key escrow and recovery of real production data are NOT VERIFIED.

### 3. Feature findings

Working means the described check passed within its stated scope. Partial means a material limit remains. Broken means the tested path failed. Missing indicates no matching implementation found in the inspected scope.

|Feature|Status|Evidence and limits|
|---|---|---|
|Registration|Working|User and shop received 201. A pending shop could not sign in. Public admin signup returned 403. Invitation-only configuration NOT VERIFIED.|
|Login|Working|User and administrator authentication succeeded. Invalid, missing, expired and wrong-role cases below.|
|PDF upload|Working|Synthetic upload, policy, agent release and owner receipt completed. Office conversion NOT VERIFIED.|
|Encryption|Working|CryptoService tests and restored protected document passed. DocumentService encrypts before storage, CryptoService uses AES-GCM and wraps the per-document key. Independent forensic inspection of disk and key custody NOT VERIFIED.|
|Manual code and QR|Working|Test checked distinct 16-character manual code, PNG and actual QR decode through synthetic video. Both credentials checked after quota consumption. Physical camera NOT VERIFIED.|
|Shop verification|Partial|Admin activated a pending shop in browser. Business identity checks and physical shop inspection NOT VERIFIED.|
|Approval and copy quota|Working|Owner-approved job and exact two-copy grant tested. Duplicate dispatch returned the same job. SQL race accepted one request.|
|Shop preview|Partial|403 by default, no-store PNG after opt-in, 403 after opt-out. First page only. Shop-specific restriction discussed below.|
|Watermarking|Partial|WatermarkServiceTest passed. AccessService calls the PDF overlay with transaction, shop and UTC time. Preview draws shop ID. Visual readability in output NOT VERIFIED.|
|Print release|Working|Shop document request denied, enrolled agent collected payload, callback and duplicate acknowledgement checked.|
|Mock printer|Working|Real Windows virtual PDF queue produced a file with PDF signature. No paper used.|
|Physical printing|NOT VERIFIED|Paper, duplex, colour fidelity, jams and offline hardware NOT VERIFIED.|
|Policy expiry|Partial|CleanupServiceTest exercised expired policy. Waiting through actual policy expiry with queued jobs NOT VERIFIED. JWT expiry checked separately.|
|Automatic deletion|Partial|Receipt and absence of stored .bin files checked after exhaustion. Key removal covered by unit test. Direct key-row inspection after release, abandoned uploads and manual revocation cleanup NOT VERIFIED.|
|Audit log|Partial|Audit tests and admin GET passed. Owner history issue below. Log completeness and tamper resistance NOT VERIFIED.|
|Owner audit page|Broken|GET /audit as USER returned 500. The server only declares a per-document route for owners.|
|Admin controls|Partial|Stats, users, audit, shop approval, enrollment, device revocation and failed delivery resolution checked.|
|Admin document list|Broken|HTTP 500 with and without pagination.|
|Email verification and reset delivery|NOT VERIFIED|Routes and account-link storage found. No external message sent.|
|Public deployment|NOT VERIFIED|No cloud, real HTTPS, Docker startup or public load test in this review.|

### 4. Administrator authentication

All roles use Login.jsx at /login. The browser submits POST /auth/login. There is no role picker or admin password separate from the account password. The server determines privileges.

|Control|Meaning and check|
|---|---|
|Email|Trimmed in Login.jsx. LoginRequest.java requires nonblank email syntax. AuthService.login looks up the account ignoring case. Unknown address 401, blank 400 via HTTP.|
|Password|Login.jsx blocks missing credentials. LoginRequest requires a nonblank value. AuthService uses the password encoder against the stored hash and requires ACTIVE. Wrong 401, blank 400. Eye icon only changes visibility.|
|Authenticator code|Optional expandable input limited to six characters. LoginRequest caps length. AccountSecurity.accepts checks the configured admin email and a six-digit time-based code when SECUREPRINT_ADMIN_TOTP_HEX is configured. It accepts adjacent 30-second periods and records the last accepted step to prevent reuse. With no configured secret, blank and arbitrary six-character input both returned 200. Overlength returned 400.|
|Sign in|AuthController.login passes the request and client address to AuthService. Login failures feed attempt tracking. Successful login issues a signed access token. Lockout threshold NOT VERIFIED.|
|Bearer token|No form field. JwtService.parse validates signature, issuer, audience and time. JwtAuthFilter checks the database account status and session version, then loads the database role. SecurityConfig and @PreAuthorize restrict access.|
|Registration|AuthController.signup applies the public signup switch. AuthService.signup rejects ADMIN including through the shared signup service. Tested public admin signup returned 403.|
 
Configured MFA run and repeat, using a temporary randomly generated secret. The first request after expiry used the original token without refreshing it.
```
blank MFA 401
wrong MFA 401
valid MFA 200
reused MFA 401
/admin/users 200
/admin/audit 200
/admin/stats 200
/admin/documents 500
expired admin GET /admin/users 401
blank MFA 401
wrong MFA 401
valid MFA 200
reused MFA 401
/admin/users 200
/admin/audit 200
/admin/stats 200
/admin/documents?page=0&size=20 500
/admin/documents 500
expired admin GET /admin/users 401
org.springframework.data.mapping.PropertyReferenceException: No property 'createdAt' found for type 'Document'
```
401 means authentication failed or expired. 403 means the requested action was forbidden. GET /admin/users produced 403 with a USER token, 401 without credentials and 200 with a valid ADMIN token. A PRINT_SHOP token against this endpoint is NOT VERIFIED. The MFA setting on the existing persistent server is NOT VERIFIED.

### 5. API and database inventory

49 active application method/path combinations were cross-checked against controller annotations. The disposable schema contained 16 tables including migration history.

These are the application mappings read from active Spring controllers, SecurityConfig and method guards. Roles are declared access, subject to account status, object ownership, policy and job checks. A full runtime cross-product of endpoints and roles is NOT VERIFIED. Braces mark variable IDs. Public means no portal login required. The agent uses a device secret instead of a portal login.

|Allowed caller|Method and path|Purpose|
|---|---|---|
|Public|GET /ready|Service and database readiness|
|Public if enabled|POST /auth/signup|User or pending shop only|
|Public|POST /auth/login|Check credentials|
|Session cookie|POST /auth/refresh|Renew session with X-Session-Request=1|
|Public session action|POST /auth/logout|Clear session with X-Session-Request=1|
|Any authenticated role|POST /auth/sessions/revoke|Sign out everywhere|
|ADMIN|POST /auth/provision|Create user or shop through signup service|
|Public|POST /auth/account/verify/request|Request verification|
|Public|POST /auth/account/reset/request|Request reset|
|Link holder|POST /auth/account/verify|Confirm email|
|Link holder|POST /auth/account/reset|Set new password|
|USER|POST /documents|Upload multipart file|
|USER|GET /documents|List owned documents|
|USER|GET /documents/summary|Dashboard totals|
|USER|GET /documents/{id}|Metadata|
|USER|DELETE /documents/{id}|Delete|
|USER|GET /documents/{id}/audit|Document history|
|USER|GET /documents/{id}/versions|Version list|
|USER|GET /documents/{id}/versions/{versionId}/content|Owner PDF content|
|USER|POST /documents/{id}/policy|Create sharing rules|
|USER|GET /documents/{id}/policy|Read sharing rules|
|USER|GET /policies/{id}/qr|QR image|
|USER|POST /policies/{id}/preview-setting|Toggle shop preview|
|USER|POST /policies/{id}/revoke|Close access|
|USER|GET /owners/me/print-receipts|Release and deletion status|
|USER|GET /print-directory|Available shop devices|
|USER|POST /policies/{id}/exact-grant|Preauthorize exact job|
|USER|GET /owners/me/requests|Owner requests|
|USER|GET /owners/me/pending-requests|Waiting decisions|
|PRINT_SHOP|POST /requests|Request printing|
|PRINT_SHOP or USER|GET /requests/{id}|Request details|
|PRINT_SHOP|GET /requests/mine|Shop requests|
|USER|POST /requests/{id}/approve|Approve|
|USER|POST /requests/{id}/reject|Reject|
|PRINT_SHOP|POST /requests/preview|Opt-in watermarked PNG|
|None for content|GET /requests/{id}/document|Shop handler explicitly denies browser release|
|PRINT_SHOP|GET /shop/devices|Registered printers|
|PRINT_SHOP|GET /shop/device-jobs|Recent delivery status|
|PRINT_SHOP|POST /requests/{id}/dispatch|Queue approved job|
|Enrolled device|POST /agent/claim|X-Device-Secret, pick up signed payload|
|Enrolled device|POST /agent/jobs/{id}/result|X-Device-Secret, report submission|
|ADMIN|GET /admin/users|List and filter accounts|
|ADMIN|PATCH /admin/users/{id}/status|Change account status|
|ADMIN|GET /admin/documents|Metadata list, currently 500|
|ADMIN|GET /admin/stats|Dashboard statistics|
|ADMIN|GET /admin/audit|Global audit|
|ADMIN|POST /admin/print-devices|Enroll device|
|ADMIN|DELETE /admin/print-devices/{id}|Revoke device|
|ADMIN|POST /admin/device-jobs/{id}/resolve|Review uncertain delivery|

Inactive controllers have no @RestController registration. EditController.java declares POST /requests/edit and PublicAccessController.java declares POST /access/view and /access/download. These are not live application endpoints. Framework paths include /error (permitted) and configuration-dependent /swagger-ui/** and /v3/api-docs/**. Actual documentation exposure and framework-generated OPTIONS/HEAD responses are NOT VERIFIED.

#### Database
Read directly from information_schema.columns on the disposable workflow database. No data values are included. The configured PC's shared-local Flyway history uses sp_flyway_history in Start-Local.ps1 in place of flyway_schema_history. Production and persistent local database contents are NOT VERIFIED.

|Table|Purpose|Columns in database order|
|---|---|---|
|flyway_schema_history|Migration ledger|installed_rank, version, description, type, script, checksum, installed_by, installed_on, execution_time, success|
|sp_access_policies|Policy, credentials and quota|id, document_id, token, max_print_count, current_print_count, max_edit_count, current_edit_count, expiry_timestamp, revoked, created_by, created_at, token_hash, token_ciphertext, manual_hash, manual_ciphertext, shop_preview|
|sp_access_policy_actions|Permitted actions|policy_id, action|
|sp_account_links|Verification and reset links|user_id, purpose, digest, expires_at|
|sp_action_requests|Requests and authorized settings|id, document_id, policy_id, type, requested_by, status, pending_version_id, transaction_id, decision_note, requested_at, decided_at, released_at, copies, authorized_device, authorized_printer, authorized_version, authorized_digest, settings|
|sp_audit_logs|Activity records|id, actor_id, document_id, action, status, details, timestamp|
|sp_blob_deletions|Pending file removals|path, queued_at|
|sp_credential_attempts|Login throttling|id, subject_key, ip_address, endpoint, failure_count, locked_until, updated_at|
|sp_device_jobs|Delivery state|id, request_id, device_id, state, expires_at, updated_at|
|sp_document_keys|Wrapped document keys|document_id, wrapped_key, created_at, key_version|
|sp_document_versions|Encrypted file locations|id, document_id, version_number, encrypted_path, status, edited_by, change_note, created_at|
|sp_documents|Ownership and retention|id, owner_id, filename, content_type, size_bytes, uploaded_at, deleted, deleted_at, temporary_print|
|sp_exact_print_grants|Preauthorized job|policy_id, device_id, version_id, content_digest, copies, settings|
|sp_print_devices|Enrolled printers|id, shop_id, printer, secret_hash, revoked, last_seen|
|sp_refresh_sessions|Session renewal|token_hash, user_id, expires_at|
|sp_users|Accounts and roles|id, name, email, password_hash, role, status, created_at, email_verified, session_version, last_mfa_step|

### 6. Pages and screenshots

App.jsx route inventory. Role gates wrap the three dashboards. Page behavior is from route/component inspection unless a test above confirms it. Clicking every control, mobile layouts and accessibility are NOT VERIFIED.

|URL|What the visitor sees or does|
|---|---|
|/ and unmatched paths|HomeRedirect sends a known role to its dashboard or falls back to login|
|/login|Shared sign-in with optional authenticator code|
|/register|Request a user or shop account|
|/account/reset|AccountRecovery in password reset mode|
|/account/verify|AccountRecovery in email verification mode|
|/user, /shop, /admin|Each redirects to its own dashboard|
|/user/dashboard|Document summary, upload shortcut and receipts|
|/user/documents|MyDocuments upload, own preview, access rules, code, QR, exact authorization, shop preview switch and deletion|
|/user/upload, /user/policies, /user/qr-access|Aliases redirect to /user/documents|
|/user/approvals|Review, approve or reject shop requests|
|/user/audit|Broken history request. AuditHistory.jsx uses /audit, which returned 500|
|/user/settings|Account role, sign out and revoke sessions|
|/shop/dashboard|Counts from filtered shop requests|
|/shop/scan-token|Scan QR or type code, select printer, copies and settings, optional preview|
|/shop/requests|ShopRequests with status filter|
|/shop/approved-jobs|Dispatch an approved request and inspect job state|
|/shop/history|Same ShopRequests component as /shop/requests, initial filter ALL|
|/shop/settings|Shared session controls|
|/admin/dashboard|Statistics|
|/admin/users|Account list and status management|
|/admin/print-shops|Shop approvals, printer enrollment, revocation and delivery resolution|
|/admin/documents|DocumentRecords requests paginated metadata. Backend returned 500|
|/admin/audit-logs|AuditHistory with /admin/audit. API returned 200|
|/admin/settings|Shared session controls|

**UI limitations.** The two history/list shop paths duplicate a screen. PrintShops.jsx asks for IDs via prompts and sends reissue=false when resolving a job. An admin reissue choice on that control is Missing. ProjectPages.jsx settings expose sign-out actions only. AuditHistory.jsx hardcodes the PRINT label as “Document Printed”, which overstates spool acceptance. Placeholder.jsx contains “Coming Soon” but has no App.jsx route. A complete dead-button inventory is NOT VERIFIED.

**Screenshot plan.** Use fake names and a synthetic PDF. Capture (1) login with authenticator section expanded, (2) pending shop and approval, (3) owner upload and preview permission, (4) exact copies, expiry and masked QR/code, (5) shop printer and settings, (6) owner approval, (7) shop dispatch and queue acceptance, (8) virtual PDF watermark, (9) receipt showing zero copies and cleanup, (10) admin audit. Keep screenshots of the two failed pages in the defect appendix. Hide live codes, email addresses, device secrets and account tokens. Screenshots were not captured. Visual fidelity is NOT VERIFIED.

### 7. Shortcuts, mocks and secret handling

AccountSecurity.java defaults SECUREPRINT_VERIFY_EMAIL to false. A new user signed in without an email challenge in the isolated run. The default setup therefore does not establish ownership of the email address. SecurityConfig.java uses BCrypt for password checks.

- Start-Local.ps1 defaults to Microsoft Print to PDF, loopback and an HTTP-compatible refresh cookie. The saved PDF is a real readable output outside application cleanup.
- tests/local_copy_quota.py uses disposable MySQL with an initially passwordless local root, synthetic credentials, accelerated cleanup, a higher request limit and a simplified quota table. tests/local_device_workflow.py uses synthetic jobs and simulates failure callbacks. tests/local-workflow.cjs supplies a synthetic camera stream. tests/agent_restart.py uses a loopback HTTP fixture. tests/local_restore_drill.py uses temporary keys and data.
- Unit tests use fixtures and mocks. They did not catch the real JPA sort failure. The configured GitHub verify workflow runs Maven and frontend lint/build. The Windows integration scripts are separate. No skipped Maven tests. The paper-evidence/reproduce.ps1 evidence regeneration and Docker launch, manual Postman PDF, hosted CI and optional converter are NOT VERIFIED.
- Source text search found no explicit TODO/FIXME markers in the reviewed application paths. Legacy edit services, edit fields, counters, version handling and tests remain. The disabled public controllers are listed above. The empty nested printshare frontend/secure-print Git link points to another revision. Its contents are NOT VERIFIED.
- **Literal secrets:** src/main/resources/application-demo.yml contains admin password ***, JWT secret *** and master key ***. Treat this profile as unsafe for real data. JwtService.java contains a rejected example secret ***. JwtServiceTest.java contains a fixed test signing value ***. CryptoServiceTest.java and AuthServiceTest.java include test key/password fixtures ***. The workflow and restore scripts generate credentials. No actual private values are reproduced.
- The normal application.yml uses external values for database password, JWT secret and master key. Local .local credential XML, frontend .env values, Git history, binary files and third-party dependencies were not exhaustively scanned. Absence of other secrets is NOT VERIFIED.

### 8. Changes

**This review changed no application source, tests, configuration or migrations.** It created the report, diagnostic output and normal build artifacts. No commit, push, migration of the persistent database or deployment was performed by this review.

Git comparison against 5ba95c0, excluding nested repositories, reported **51 tracked files changed, 545 insertions and 801 deletions**. This is the pre-existing working tree compared with HEAD. Git does not establish who wrote each uncommitted change. Untracked files do not count in those totals.

- Added locally: ExactPrintController.java, PrintSettings.java, DocumentPreview.jsx, PrintSettings.jsx, useAuth.js, parallel migration sets for temporary retention, copy counts, exact printer grants, manual codes, heartbeat, print settings and preview, plus packaging and runbooks.
- Changed locally: agent signatures and printing, policy/request models and services, device jobs, cleanup, dashboards, authentication context, navigation, shop and admin screens, workflow tests.
- Removed from active behavior: legacy shop viewing, downloading and editing through disabled controllers. Direct shop PDF delivery is denied. No tracked whole-file deletion appeared in the comparison. Attribution to earlier sessions is NOT VERIFIED.

### 9. Problems in priority order

|Priority|Problem and consequence|Evidence / release check|
|---|---|---|
|High|Demo credentials and keys are embedded. A server using them would share known credentials and key material. MFA is optional in the tested default configuration.|application-demo.yml and actual blank/arbitrary MFA successes. Confirm non-demo profile, independent keys and mandatory administrator MFA before real use. Hosted settings NOT VERIFIED.|
|High|Opt-in preview may expose the first page to another approved shop holding the code.|AccessService.shopPreview checks active shop, token, PRINT policy and preview flag. No designated-device match was evident there. Cross-shop runtime result NOT VERIFIED.|
|High|Temporary uploads with no active policy may remain stored. Manual revocation alone does not demonstrate erasure.|CleanupService selects a non-revoked policy and returns if absent. PolicyService.revoke marks revocation. Verify orphan, revoked and interrupted lifecycles. Actual retained files in those cases NOT VERIFIED.|
|High|Readable virtual printer output survives application cleanup.|The test produced a separate PDF. Use synthetic documents only. Physical spool storage and workstation controls NOT VERIFIED.|
|High|Deployment from the current commit may omit required files.|Git lists essential code and migrations as untracked. A clean checkout build is NOT VERIFIED.|
|Medium|Admin document list is broken.|AdminDashboardService.pageable sorts by createdAt. Document.java defines uploadedAt. Both GET variants returned 500 and the server logged PropertyReferenceException.|
|Medium|User audit history is broken.|AuditHistory.jsx defaults to /audit, returning 500. AuditController exposes /documents/{id}/audit only. The per-document endpoint at runtime is NOT VERIFIED.|
|Medium|Job review and receipt wording can mislead operators.|Manual IDs and fixed no-reissue control. Queue acceptance cannot establish paper delivery. Real disconnect recovery on a physical workstation NOT VERIFIED.|
|Lower|Large JavaScript bundle and duplicated shop navigation.|Vite warning and App.jsx route mapping. Slow-network impact NOT VERIFIED.|

**Release decision:** the demonstrated synthetic PDF workflow passed. The two reproducible server failures and unresolved privacy, retention and deployment checks prevent a claim of full production readiness.

