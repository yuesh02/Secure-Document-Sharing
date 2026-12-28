# PrintShare Phase 2 · backend and recovery

Tested from a fresh Git archive on the development PC using temporary MySQL instances, synthetic documents, a loopback SMTP receiver, a virtual Windows print queue and the browser scripts. No live database changes or deployment.

## Operating notes

- Continue using the installed Flyway locations and history table. MigrationConfig appends db/common for both historical baselines. Put future migrations there, starting at V18. Never switch an existing installation between baselines. V17 adds operational tables and leaves existing document records untouched.
- POST /documents and POST /requests accept a UUID Idempotency-Key. Both React forms reuse it for the same retry while mounted. Keep the key for retries across client restarts. Results are scoped to the actor and operation for 24 hours. A changed payload returns 409. Requests without a key remain compatible but lack this retry guarantee. Repeating an identical approval decision is safe. An opposite decision conflicts.
- A failed upload leaves a durable reservation. After ten minutes the recovery worker queues the encrypted blob and staging path for deletion. It only handles reserved names. Existing untracked files are never swept blindly. Monitor dedicated storage capacity separately.
- GET /owners/me/print-receipts and GET /shop/device-jobs accept zero-based page and size up to 100. Their list response shape is unchanged. GET /ready checks MySQL. GET /admin/operations exposes review, deletion queue and stale upload counts to administrators. Alert warnings go to application logs every five minutes while counts are nonzero. External forwarding and paging are NOT VERIFIED.
- DELETE /account requires a user or shop bearer token and a JSON password field. Outstanding claims or uncertain deliveries block erasure. Otherwise it revokes access, deletes keys, queues file deletion and replaces identity fields with a disabled tombstone. Relational IDs and job evidence remain for referential integrity. Administrative accounts cannot self-delete. The frontend control is deferred to Phase 4.
- Database audit logs are purged after 90 days. Credential attempts and retry keys age out after one day. Batches run every five minutes by default. Keep application logs for at most 30 days using host rotation. Host enforcement is NOT VERIFIED. Backups can still contain old data. Restrict access, expire backup copies and reapply erasures before restoring service.
- Use the encrypted backup and restore procedure in WINDOWS_RUNBOOK.md. Store the key ring separately from the database, encrypted files and archive. To rotate document wrapping keys, stop writers, back up and keep APP_MASTER_KEY unchanged. Append a new version and independent Base64-encoded random 32-byte key in APP_ADDITIONAL_KEYS using version:key pairs separated by commas. Set APP_KEY_VERSION to that version and PRINTSHARE_REWRAP_ON_START=true for one maintenance start. Check sp_document_keys.key_version and open a protected document before resuming traffic. Unset the rewrap flag. Keep prior keys for backups. Version 1 still protects policy credentials. Do not discard it.

## Mail setup

Brevo was selected for external SMTP. No account credentials or personal address belong here. Keep the owner and login in a private password manager. Set SPRING_MAIL_HOST, SPRING_MAIL_PORT (default 587), SPRING_MAIL_USERNAME, SPRING_MAIL_PASSWORD, SECUREPRINT_MAIL_FROM, SECUREPRINT_PORTAL_URL and SECUREPRINT_VERIFY_EMAIL=true in the API environment. Use a verified sender, HTTPS portal URL and a dedicated SMTP credential. Authentication, mandatory STARTTLS and certificate hostname checks are enabled by default. Without an SMTP host the existing Resend integration remains available. Never enable mail debugging or record recovery links. External registration, verified sender and inbox delivery are NOT VERIFIED.

## Reproduction

From the backend run mvn -B package, python tests/startup_security.py, python tests/agent_restart.py, python tests/local_restore_drill.py, python tests/local_copy_quota.py --workflow and python tests/local_copy_quota.py --workflow --mail-only. The restore drill needs an existing .local directory. The workflow expects the sibling frontend with dependencies installed. Frontend commands were npm.cmd ci --no-audit --no-fund --fetch-retries=0, npm.cmd run lint and npm.cmd run build. The browser suite runs through the workflow script. No separate frontend unit script exists.

The initial reflection test needed the new method signature. The first upload race returned 201,409,201,409. Replacing the shared-lock upgrade with an exclusive per-actor upsert fixed it. All final commands exited 0. The workflow checks that the previous timestamp exception, generated Spring password and Flyway upgrade warning are absent. Java agent and class sharing warnings, Commons Logging discovery and Tailwind timing diagnostics remain.

NOT VERIFIED — a physical printer, real provider mail, full endpoint-by-endpoint authorization matrix, arbitrary power loss, extreme PDF resource usage, clean host installation, production key escrow, deployed monitoring or public HTTPS. Simulated abandoned reservations and agent restart tests cover selected failures only. No claim of security clearance.

## Final output excerpts

~~~
[INFO] Tests run: 67, Failures: 0, Errors: 0, Skipped: 0
[INFO] BUILD SUCCESS
added 190 packages in 19s
> eslint .
✓ built in 7.53s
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
Both migration histories applied. 24 concurrent two-copy updates: 1 accepted, 23 rejected, 2 copies consumed.
Abandoned upload intent and staging files recovered. Old audit fixture purged.
Standard Commons Logging discovery in action with spring-jcl: please remove commons-logging.jar from classpath in order to avoid potential conflicts
401 and 403 JSON, malformed PDF, four concurrent upload retries and mismatched retry checks passed.
Owner version preview passed. Shop and unrelated owner denied.
Admin documents and owner-only audit passed.
Verified default, unassigned and other shop denial, chosen shop PNG and opt-out.
PDF upload, job dispatch, one-time device delivery, spool callback and output PDF passed. 348367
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
Admin resolution dialog, document list and owner audit rendered in browser.
Verified admin MFA disabled startup warning.
Loopback SMTP verification, reset, single-use links, session invalidation and JSON 429 passed.
~~~
