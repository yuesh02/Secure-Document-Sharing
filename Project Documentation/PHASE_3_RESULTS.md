# Phase 3 · Windows printing

The Phase 3 target for this run was a local virtual printer. No physical queue was connected. Brevo was deferred by request. Nothing was installed as a persistent system service or deployed.

## What changed

- Admin registration returns a device ID and a one-use code valid for five minutes. Only the paired workstation receives the persistent device credential. V18 extends the current schema without removing old registrations. An existing workstation must run the updated agent to report capabilities.
- Windows service installation uses a compiled .NET Framework host, delayed automatic startup, a Spooler dependency, LocalService, per-service file permissions and Windows DPAPI. The Java child gets the credential over a private input pipe. The foreground launcher uses the Windows user's protected credential file.
- The agent checks the queue, reports readiness and supported options, verifies the signed release and records submission in its journal. Offline or unsupported jobs are blocked before release. A crash after release requires acknowledgement or review, never an automatic replacement. The server treats reports older than one minute as offline.
- A printer may report incomplete capabilities. The shop and exact-authorization screens filter settings based on driver reports. The driver checks the final combination again at submission. A physical failure after Windows accepts a job may still require manual reconciliation.
- The local virtual path uses Microsoft Print to PDF. Windows reported a one-copy limit for this driver. The test agent expands selected pages into the authorized number of copies inside one spool submission. Physical queues use native driver copies. The shop browser receives job information and optional preview images only.
- The test harness keeps one synthetic spool file inside the temporary test directory for browser input. Interactive virtual output is checked and deleted. Use synthetic files only. Never publish the loopback test server.

## Reproduce

See the [Windows runbook](WINDOWS_RUNBOOK.md#5-demo-workstation-terminal-three). Use the same source revision for the API, frontend and agent. From the frontend run `npm.cmd ci`, `npm.cmd run lint` and `npm.cmd run build`. In a Windows backend terminal with Java 17 or newer, Windows PowerShell, Python, Edge, MySQL and Microsoft Print to PDF available, run the following.

~~~powershell
mvn -B package
$env:PRINTSHARE_TEST_JAR = (Resolve-Path .\target\secure-print-0.0.1-SNAPSHOT.jar).Path
New-Item -ItemType Directory -Force .local | Out-Null
python tests/startup_security.py
python tests/agent_restart.py
python tests/service_host.py
python tests/local_restore_drill.py
python tests/local_copy_quota.py --workflow --mail-only
$env:PRINTSHARE_SCREENSHOTS = (New-Item -ItemType Directory -Force .local\screens).FullName
python tests/local_copy_quota.py --workflow
.\Install-Agent.ps1 -ValidateOnly -ApiUrl https://localhost:8443 -Printer 'Microsoft Print to PDF'
~~~

The installer preflight compiles the host and discovers the queue without contacting the sample URL. The service test runs the actual supervisor with a synthetic child and machine-protected test credential. The separate printer workflow runs the real Java agent.

## Limits

NOT VERIFIED — service registration under Windows Service Control Manager, boot before sign-in, permissions of a real machine-wide printer, physical paper output, actual power loss, production HTTPS connectivity and external email. A valid Windows service installation requires an elevated terminal and a physical queue. Restart tests inject both durable journal states. No live data was migrated.

The first installer check found multiple Java executables on PATH. The installer now chooses the first. The extended workflow exposed a PowerShell 7 module path inherited by Windows PowerShell. The test now lets the child discover its own modules. The C# harness uses Windows-native source paths. Build diagnostics included dynamic Java agent loading, class sharing, Commons Logging discovery and Tailwind timing.

## Final verification excerpts

Backend package, npm install, lint and production build completed successfully. The disposable workflow used Microsoft Print to PDF and a synthetic camera stream. The screenshot review exposed an obsolete queued message after submission. The shop now checks the latest job state, and the browser test rejects stale queued text.

~~~
[INFO] Tests run: 72, Failures: 0, Errors: 0, Skipped: 0
[INFO] BUILD SUCCESS
added 190 packages in 13s
> eslint .
✓ built in 5.78s
SECUREPRINT_ADMIN_TOTP_HEX: refused before database initialization (exit 1)
SPRING_PROFILES_ACTIVE: refused before database initialization (exit 1)
JWT_SECRET: refused before database initialization (exit 1)
APP_MASTER_KEY: refused before database initialization (exit 1)
DB_PASSWORD: refused before database initialization (exit 1)
ADMIN_PASSWORD: refused before database initialization (exit 1)
Both restart states acknowledged before polling. No document payload supplied or reprinted.
Production MFA: missing, empty, wrong and replayed codes rejected; fresh code accepted.
Restored document keys rewrapped to version 2 and document opened.
Encrypted backup restored into an empty database; restored account authenticated and its protected document opened.
Loopback SMTP verification, reset, single-use links, session invalidation and JSON 429 passed.
Windows service host loaded.
Agent jar, queue and service executable verified. No service installed.
Service HTTP origin blocked.
Virtual queue blocked for hosted service.
Service supervisor: machine DPAPI, private stdin, child restart and stop passed.
Both migration histories applied. 24 concurrent two-copy updates: 1 accepted, 23 rejected, 2 copies consumed.
Expired pairing refused.
Virtual launcher pairing, Windows protected credential reload and reporting passed.
Abandoned upload intent and staging files recovered. Old audit fixture purged.
401 and 403 JSON, malformed PDF, four concurrent upload retries and mismatched retry checks passed.
Owner version preview passed. Shop and unrelated owner denied.
Admin documents and owner-only audit passed.
Pairing race: one success, one denial. Wrong printer, replay and unsupported duplex rejected.
Verified default, unassigned and other shop denial, chosen shop PNG and opt-out.
Offline workstation blocked before release. Agent will report recovery and claim the same job.
Virtual queue output verified: 2 page(s).
Virtual queue submitted two copies with range 1 and colour selected.
PDF upload, job dispatch, one-time device delivery, spool callback and output PDF passed. 345235
Owner receipt confirmed closed access, zero remaining copies and completed cleanup
Account erasure, password confirmation, token revocation and reactivation denial passed.
Mixed policy rejected, failed delivery reconciled exactly once, device and account sessions revoked.
Revoked, expired and abandoned uploads deleted with files and keys.
Keyboard menu and device dialogs passed.
Administrator approved registered shop in browser
Camera decoding passed using the actual policy QR and a synthetic video stream
Shop dispatched the job approved by its owner to the enrolled workstation.
Advance shop selector loaded
Exact two-copy authorization, manual code and permitted preview passed.
Browser to Windows spool: 4 pages confirmed, virtual output removed and owner deletion receipt verified.
Admin resolution dialog, document list and owner audit rendered in browser.
Verified admin MFA disabled startup warning.
~~~

One intermediate run timed out decoding a fixed-size synthetic camera frame. The final camera fixture varies distance and still requires an exact match against the real policy token. The final browser run exited 0 and captured 31 desktop and mobile pairs in the ignored review directory. The shop submission and owner deletion screens were visually checked on mobile.
