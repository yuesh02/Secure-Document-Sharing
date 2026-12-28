# PrintShare Phase 1 · 25 December 2026

The admin document sort, owner-scoped audit query, selected-shop preview checks and temporary cleanup already existed. Their regression cases ran again without changing those paths.

The packaged backend now validates configuration before database initialization. Strict mode is the default. Demo mode is rejected. The only password-only option is the explicit local profile bound to 127.0.0.1. Authentication requires the account security component. See [startup requirements](WINDOWS_RUNBOOK.md#administrator-authenticator-setup) before upgrading. Existing account passwords and sessions are not rotated by changing environment variables.

Checks reject missing, malformed, short, repeated, reused and known retired credentials in the tested cases. They cannot establish that every supplied credential was generated securely. Use independent random credentials and rotate any exposed values. An existing installation using a rejected key needs an isolated migration before switching.

## Test run

Built the staged application from a disposable Git archive. Used the installed JDK, Node, Windows virtual queue, MySQL and browser. No live database or hosted services were used.

Backend commands from the backend directory were `mvn -B package`, `python -u tests/startup_security.py`, `python -u tests/agent_restart.py`, `python -u tests/local_restore_drill.py` and `python -u tests/local_copy_quota.py --workflow`. The workflow runs the device and browser scripts. The separate packaged startup probe used PRINTSHARE_TEST_JAR pointing at the archive build. The restore test used the production profile with synthetic credentials. The browser workflow used the explicit local profile.

Frontend commands were `npm.cmd ci --no-audit --no-fund --fetch-retries=0`, `npm.cmd run lint` and `npm.cmd run build`. All three exited 0. No standalone frontend unit-test command is defined.

~~~
[INFO] Tests run: 67, Failures: 0, Errors: 0, Skipped: 0
[INFO] BUILD SUCCESS
added 190 packages in 18s
> eslint .
✓ built in 12.11s
~~~

The 67 include 18 new startup tests. All six deliberately invalid JAR launches exited 1 as expected. The probe itself exited 0. Docker Compose configuration validation exited 0 with the authenticator variable supplied and 1 when empty. PowerShell launcher syntax errors numbered zero.

## Warnings and remaining checks

- During the restore readiness probe an unauthorized request returned HTTP 401, but the servlet logged InvalidDefinitionException for java.time.Instant. SecurityConfig creates a bare ObjectMapper when writing the response. RateLimitFilter uses the same pattern. Cover 401, 403 and 429 JSON bodies in Phase 2. Only the unauthorized serialization error was observed at runtime.
- Flyway warned about MySQL 9.4 compatibility. Spring Security logged a default user auto-configuration warning. Review that configuration in Phase 2. Java reported dynamic agent loading and class sharing warnings. Vite flagged Tailwind transform time.
- NOT VERIFIED — physical printing, installed service, clean host installation, live migration, SMTP, real authenticator hardware, running containers, hosted HTTPS, full dependency and security clearance.

## Selected output from the isolated runs

All backend test commands exited 0.

~~~
SECUREPRINT_ADMIN_TOTP_HEX: refused before database initialization (exit 1)
SPRING_PROFILES_ACTIVE: refused before database initialization (exit 1)
JWT_SECRET: refused before database initialization (exit 1)
APP_MASTER_KEY: refused before database initialization (exit 1)
DB_PASSWORD: refused before database initialization (exit 1)
ADMIN_PASSWORD: refused before database initialization (exit 1)
Both restart states acknowledged before polling. No document payload supplied or reprinted.
Production MFA: missing, empty, wrong and replayed codes rejected; fresh code accepted.
Encrypted backup restored into an empty database; restored account authenticated and its protected document opened.
Both migration histories applied. 24 concurrent two-copy updates: 1 accepted, 23 rejected, 2 copies consumed.
Standard Commons Logging discovery in action with spring-jcl: please remove commons-logging.jar from classpath in order to avoid potential conflicts
Owner version preview passed. Shop and unrelated owner denied.
Admin documents and owner-only audit passed.
Verified default, unassigned and other shop denial, chosen shop PNG and opt-out.
PDF upload, job dispatch, one-time device delivery, spool callback and output PDF passed. 345430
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
