# Secure Print containers

From the repository root on a machine with Docker Engine and Compose v2:

    python tools/init-compose.py --admin-email owner@example.com

The generator now writes SECUREPRINT_ADMIN_TOTP_HEX. Import the same seed into your authenticator using its Base32 encoding. Keep existing seeds unchanged. See [release operations](RELEASE.md) for environment selection, HTTPS, rollback and recovery. The API enforces strict settings even without an explicit profile. Keep the generated passwords and keys private.

    python tools/stack.py dev config --quiet
    python tools/stack.py dev up --build -d
    python tools/stack.py dev ps

Open http://localhost:3001. The new MySQL volume starts empty and the API seeds the administrator specified in the root .env. Read ADMIN_PASSWORD from that private file. The generator refuses to replace an existing file. Preserve the database, document volume and wrapping keys together. Use python tools/stack.py dev down to stop the stack. Adding -v deletes its volumes.

Public signup is closed by default. An administrator can provision a USER or PRINT_SHOP by sending an authenticated POST to /api/auth/provision with name, email, password and role. Approve the shop through the administrator portal. For independent local testing, PUBLIC_SIGNUP=true enables the registration screen’s signup action. Recreate the API after changing its environment. The Windows desktop agent runs at the shop. Set SECURE_PRINT_API_URL on the workstation to the public portal origin, configure APPROVED_PRINTERS on the API, and follow the workstation pairing steps in the backend local guide.

## Deploy the same images to a cloud host

| Service | Build context | Traffic and storage |
| --- | --- | --- |
| Portal | printshare frontend | Publish this service over HTTPS. Set PORT to its listening port and API_UPSTREAM to the private API hostname and port, for example api:8080. |
| API | i think project | Private service. Set PORT or SERVER_PORT and mount persistent encrypted document storage at /app/storage. The entrypoint sets ownership of the mount and runs Java as UID 10001. If the host forces another UID, give that UID write access. |
| Converter | i think project/converter | Private service, default PORT=8090. Give it writable temporary storage, a read-only root filesystem and resource limits. Block internet egress and database access using your platform’s network controls. |
| MySQL | ./mysql (MySQL 8.4) or an approved MySQL 8.4 service | Give the API a JDBC URL, a schema-specific database account and persistent database storage. Enable TLS with server identity verification when connecting to a managed database. |

For a Git-connected service, set the service root directory to its build context from the table. Each directory contains its own Dockerfile. For a release with Compose, use the HTTPS and environment overlays in RELEASE.md; if it only accepts individual images, configure the four services separately.

### Hosted configuration

The left side of each environment assignment in compose.yaml is the variable the image reads. Compose convenience names such as PUBLIC_SIGNUP, APPROVED_PRINTERS, SECURE_COOKIE and PORTAL_ORIGIN are inputs to Compose. On an individual-service host use the API variable names directly.

* Set DB_URL, DB_USERNAME, DB_PASSWORD, APP_MASTER_KEY, JWT_SECRET, ADMIN_EMAIL and ADMIN_PASSWORD in the host's secret store. APP_MASTER_KEY must be a persistent Base64-encoded 32-byte key. Keep secrets out of Git and image build arguments.
* Set SECUREPRINT_PORTAL_URL and CORS_ALLOWED_ORIGIN to the exact HTTPS portal origin, and APP_REFRESH_COOKIE_SECURE=true. The portal serves the SPA, proxies /api and /agent, and scopes refresh cookies to /api/auth. Configure the TLS proxy to preserve the public hostname.
* Set SECUREPRINT_CONVERTER_URL to the private worker endpoint, for example http://converter:8090/convert. Set STORAGE_DIRECTORY=/app/storage. Use one API replica per local document volume; multiple replicas require common storage.
* Keep SECUREPRINT_PUBLIC_SIGNUP=false for staging. For a real shop set SECUREPRINT_ADMIN_TOTP_HEX, SECUREPRINT_APPROVED_PRINTERS, and the verified-mail configuration (SECUREPRINT_VERIFY_EMAIL, SPRING_MAIL_HOST, SPRING_MAIL_USERNAME, SPRING_MAIL_PASSWORD and SECUREPRINT_MAIL_FROM). Use synthetic documents until the hosted checks pass.
* Configure the portal health check at /healthz. It proxies to /ready on the API, which queries MySQL. The converter also has a private /healthz endpoint.
* Compose publishes only the portal on loopback. For a host that routes directly to a Compose port, configure BIND_ADDRESS and PORTAL_PORT explicitly and terminate TLS at its ingress. Never expose MySQL or the conversion endpoint publicly.

### Acceptance checks

Confirm the portal loads and /healthz returns 204. Upload a synthetic PDF and DOCX, submit and approve a print request, and dispatch it through a registered workstation. Restart the stack without removing volumes and verify the same account can still open the stored document. Confirm login refresh through the public HTTPS domain and check that a print-only job cannot be downloaded through the shop browser.
