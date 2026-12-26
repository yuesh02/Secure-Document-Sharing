# PrintShare release operations

This repository never deploys from CI. Obtain provider, region, budget and hostname approval before any external rollout. Start with staging and synthetic documents. Keep registration closed through the managed shop pilot.

## Fresh local install

Use Docker Engine with Linux containers, Compose 2.24.4 or newer and Python 3.10+. Run from the repository root in a clean checkout. Use a private working directory with restricted permissions. The example identity is reserved for a disposable test only.

```sh
python tools/init-compose.py --admin-email owner@example.test
python tools/stack.py dev config --quiet
python tools/check-release.py
python tools/stack.py dev up --build --wait --wait-timeout 240
python tools/compose-smoke.py
python tools/stack.py dev ps
python tools/stack.py dev down
```

The stack helper removes inherited host overrides for application settings so the private root .env controls Compose. Use the same helper for all lifecycle commands. The smoke test reads the generated credentials only for the disposable identity, uses localhost and consumes one authenticator time step. Wait for a fresh code before another login. The local profile binds the portal to loopback and permits an HTTP refresh cookie. Never expose this profile. The browser uses /api, workstations use /agent, and /healthz checks API readiness. Check the Windows runbook for pairing.

## Staging and production

Use separate machines or isolated Docker contexts and project names. Never share data, secrets, certificate storage, SMTP accounts or enrollment across environments. On a new host run the generator with a real administrator address. Store its values in the approved secret store and restrict access to Docker and the environment file. Import the generated hex seed into an authenticator by converting the raw bytes to Base32 offline. Use SHA1, six digits and 30 seconds. Preserve the original master key and all historical key versions in separate escrow. Never run the generator over an existing environment.

Add PORTAL_HOST (DNS name only), MAIL_FROM, SMTP_HOST, SMTP_PORT (587 with STARTTLS), SMTP_USERNAME and SMTP_PASSWORD (unique, 16+ characters) to the private environment. Set APPROVED_PRINTERS for the shop. Use the verified sender and test mailbox for that environment. Do not print expanded Compose output. The overlays enable secure cookies, matching HTTPS origins and email verification. Caddy needs DNS pointing to the host and inbound TCP 80 and 443. Only the portal publishes ports. Use a single API replica. Keep MySQL and conversion private.

After approval only, select the matching overlay and use the same command prefix for every operation. Example in a POSIX shell on the approved host.

```sh
environment=staging
stack() {
  python tools/stack.py "$environment" "$@"
}
stack config --quiet
stack build
stack up --no-build --wait --wait-timeout 240
stack ps
curl --fail --silent --show-error "https://$PORTAL_HOST/healthz"
```

Export PORTAL_HOST for curl separately. Test the HTTP redirect, certificate chain, cookie Secure and HttpOnly flags, MFA, verification, reset and synthetic upload through deletion with an enrolled device. Stop on any failed check, unexpected delivery or high/critical finding. Record the Git revision, resolved image IDs, migration history and evidence before considering promotion. Use the production overlay only with separate approval. There is no automatic promotion.

## Runtime compatibility

Build all four images together. The database build uses the MySQL 8.4 initialization script with the Ubuntu 26.04 MySQL 8.4 server and client. The container runs as UID and GID 999. Check that an existing volume belongs to the MySQL account, take a backup and test a copy before an upgrade. Keep the original image and volume snapshot. Never attach an upgraded data directory to an older server binary for rollback. Use a restored copy instead. The container includes mysql and mysqladmin. Use the separate maintenance environment for dumps.

The API still runs on Java 17. Update the Windows agent package with the same release. Use a rolling maintenance window with writes paused. Existing HS256 sessions must match the expected issuer, audience, subject, expiry and session version. Reauthenticate when a session fails validation.

The portal build compiles Caddy with pinned Go module updates. The converter uses headless LibreOffice. After updating any image, recheck both the functional workflow and the Grype high-severity gate on the exact images before promotion. Scans are point-in-time results. Repeat them after any rebuild or advisory database change.

## Backup and recovery

Before an upgrade, pause intake, reconcile outstanding jobs and stop portal and API writers. Keep the database running. Snapshot the immutable document volume and record the release revision and image IDs. Retain the prior images and configuration. From a restricted maintenance environment with MySQL client utilities, GPG, Python and private database connectivity, mount the stopped document volume read-only as /source. Inject DB_HOST, DB_PORT, DB_USERNAME, DB_PASSWORD and trusted GPG recipient fingerprint BACKUP_RECIPIENT. Use a new archive name each time.

```sh
python "i think project/ops/backup.py" --database secureprint --storage /source --recipient "$BACKUP_RECIPIENT" --output "$ARCHIVE" --writers-stopped
python "i think project/ops/restore.py" --archive "$ARCHIVE" --target-dir /restore/new --empty-database secureprint_restore
```

Move the encrypted archive off-host, keep decryption and wrapping keys separate, and follow the approved retention policy. For the second command use a **different** isolated MySQL instance with an empty schema and a new restore directory. Supply the GPG private key securely. Mount /restore/new/storage as /app/storage writable by UID 10001 on the recovery API. Point DB_URL to the restored schema and inject the original keys. Keep agents and external email disconnected. Verify authentication and a synthetic owner's protected document. The Windows test is python tests/local_restore_drill.py from the backend after packaging. It uses disposable databases and exercises a key rotation.

## Rollback

Stop intake and agents first. Capture the failed state for diagnosis without logging credentials or payloads. For a compatible schema, restore the previous checkout and environment, retag retained image IDs to the original project service tags, then run stack up --no-build --pull never --wait. For an incompatible schema use the isolated pre-upgrade restore above with the matching old images. Never downgrade Flyway history or delete the original volumes. Reconcile jobs against agent journals and post-backup revocations, deletions and consumed quotas before reopening access. Hold uncertain jobs for review. Verify health, login, privacy and a synthetic print before switching traffic. Keep the original state until recovery is signed off.
