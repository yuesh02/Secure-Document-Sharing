# PrintShare implementation status

## Local demo verification, 25 December 2026

The current build passed 51 Maven tests, frontend lint and the Vite build. Run
`python "i think project/tests/local_copy_quota.py" --workflow` for the disposable
MySQL, browser and virtual printer checks on this Windows PC.

Both migration histories passed. Of 24 simultaneous requests for two copies,
one succeeded and 23 were rejected. The workflow verified admin approval,
QR decoding with synthetic video, preview permission changes, owner approval,
shop dispatch, one-time delivery, Microsoft Print to PDF output and the owner's
cleanup receipt. Failed delivery reconciliation and session revocation passed.

Before public use, verify physical printing, HTTPS, persistent storage and key
recovery on the target host. Compose configuration validated, but the Docker
engine was unavailable. Use synthetic files for demos. The virtual queue
retains output PDFs separately from application cleanup.

The following entries describe earlier builds.

## Verified on 9 December 2026

| Component | Decision and evidence | Outstanding |
|---|---|---|
| Shop browser access | DISABLE. PublicAccessController and EditController are excluded from MVC registration. ScanToken no longer requests PDF blobs. AccessController already rejects browser print releases. | Authenticated HTTP and browser regression checks across all three roles. |
| Retention | MODIFY. Document marks new uploads temporary. CleanupService retains earlier documents when sharing ends. Both database histories add a default-false flag. | Test explicit revocation, unresolved jobs, orphan cleanup and deletion receipts end to end. |
| Existing database | Both full SQL histories executed on a disposable MySQL 9.4 instance. A synthetic document inserted before each final migration remained with temporary_print=0. | Live migration intentionally pending. |
| Backend and frontend | REUSE. Maven ran 51 tests with zero failures or skips. Vite production build passed. ESLint reported 29 errors and 4 warnings. | Resolve lint and verify role workflows in a browser. |
| User, shop and admin portals | MODIFY existing React routes. Preserve background native agent. | Exact job settings, preauthorization, device selection and completion receipts. |
| Credentials and print quotas | MODIFY PolicyService, RequestService and DeviceJobs. | Remove plaintext fallback, bind both credential forms to one policy, deduplicate retries and verify multi-copy concurrency against MySQL. |
| Print agent and release state | MODIFY DeviceJobs and PrintAgent. | Verify authenticated version-bound releases, durable deduplication and recovery from a lost acknowledgement. Physical output pending. |
| Storage, encryption and audit | REUSE existing encrypted storage and durable deletion queue. | Verify ciphertext, key and temporary file cleanup and receipt evidence through a complete PDF lifecycle. |
| Packaging and deployment | IMPLEMENT after PDF workflow verification. | Agent packaging, deployment configuration, CI, installation and academic demonstration documentation. Public HTTPS pending. |

Next integration test: one enrolled device, two authorized copies, one policy accessed by QR and manual entry. Assert a single release after retries, no document bytes in the shop browser, and a receipt matching the final cleanup state.

## Copy authorization and delivery retries

The shop requests a copy count and the owner sees it before approval. The count is persisted on the request and included in the signed agent payload. The Windows agent applies the verified count to the spool job. Upgrade server and agent together because the signature format has changed. Existing requests migrate to one copy.

Repeated dispatch to the same device returns its job ID. A possibly failed release retains consumed quota and blocks automatic cleanup pending review. Administrative reconciliation closes the case without refunding quota. The shop labels spool acceptance "Submitted to printer".

Verification: backend 51/51 tests passed; React production build passed. The disposable MySQL regression in tests/local_copy_quota.py applied both schema histories and ran 24 concurrent two-copy UPDATEs with a maximum of two: one succeeded, 23 were refused, and the final count was two. This tests the database guard directly. QR and manual redemption through HTTP, exact printer/version binding, preauthorization, deletion receipts and the complete workstation workflow remain pending.

## Latest integrated verification (supersedes earlier pending items above)

A clean backend package passed 51 tests. React built successfully. On disposable MySQL both migration histories applied. A two-copy release using a distinct 16-character manual code reached Microsoft Print to PDF, produced a PDF and exhausted both credentials. Repeated dispatch returned the original ID; repeated acknowledgement succeeded. The owner receipt showed closed access and completed cleanup, and the test checked the storage directory for residual encrypted files. An ambiguous result was reconciled without creating a replacement request. Of 24 competing two-copy SQL updates, one succeeded.

Headless Edge verified admin shop approval, real QR decoding over a synthetic camera stream, owner manual approval and shop dispatch. These checks complement the preauthorization API and virtual spool test. Requests bind the shop, enrolled device, printer, immutable version, encrypted-content digest and copy count. New codes are stored hashed with encrypted recovery material. Device polling updates last-seen status.

Remaining limitations include physical print validation, configurable printer settings beyond copies, durable workstation restart journaling, installer validation, production HTTPS, lint cleanup and target deployment testing. No live database migration or cloud deployment was performed.

## Workstation settings, recovery and installer verification

The manual request and one-time grant forms now include colour, sides, paper and page range. Both approval matching and the agent signature cover those settings. The agent checks the loaded PDF bounds and Java Print Service capabilities before spool submission. This check occurs after release; an unsupported setting therefore requires review and retains the consumed allowance.

The agent serializes execution per device with a file lock and records job IDs before spooling. Startup sends outstanding acknowledgements without replaying payloads. A missing submission marker is treated as uncertain. A regression started the native agent twice against a loopback acknowledgement fixture, once per journal state. Both acknowledgements preceded the next claim.

Windows installer preflight discovered the virtual queue. A disposable installation verified the packaged jar, DPAPI credential and sign-in shortcut. Actual Windows sign-out/sign-in remains untested. Install using Install-Agent.ps1 with -Printer and -ApiUrl after building the backend; enter the device secret at its protected prompt.

Final local checks: Maven package and 51 tests passed. ESLint and Vite build passed. The disposable MySQL/native-agent/browser suite passed with two colour copies of page one, including owner receipt, encrypted-file cleanup, quota concurrency and browser dispatch. Printer enumeration found only Microsoft Print to PDF and two OneNote queues. Physical media, duplex mechanics and actual paper output require an enrolled physical printer. Public HTTPS and migration of the ordinary local database remain pending.
