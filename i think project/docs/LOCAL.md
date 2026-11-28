# Running Secure Print locally

The owner portal, shop portal and administrator portal share one sign-in page at http://localhost:3000/login. The API listens on loopback port 8080. Use the Windows account that owns the project’s local secrets.

## Start the application

1. Start the local MySQL service. The launcher uses the secure_print database and the existing DB_USERNAME (or DB_USER) and DB_PASSWORD environment variables.
2. In the backend directory, run the following command.

       .\Start-Local.ps1

3. In a second PowerShell window in the frontend directory, run these commands.

       npm.cmd ci
       npm.cmd run dev

4. For the default local administrator, run the following command from the backend directory and sign in as admin@secureprint.local. The script copies the generated password to the clipboard. If you configured ADMIN_EMAIL and ADMIN_PASSWORD yourself, use those credentials instead.

       .\Copy-LocalAdminPassword.ps1

The application uses sp_ tables and sp_flyway_history inside secure_print. Keep the backend .local directory together with your database backup. It contains encrypted storage and Windows user-protected keys. Losing the master key makes existing encrypted documents unreadable.

## Complete a print job

1. Register a document owner and a print shop. In the admin portal, open Print Shops and approve the pending shop.
2. In the owner portal, open Documents and choose Create Secure Document. Upload a PDF, PNG or JPEG. Set PRINT permission, the allowed release count and a future expiry. Create secure access and share the token or QR code.
3. Sign in as the shop. Open Scan Token, enter or scan the token and submit the print request.
4. Sign in as the owner, open Pending Approvals and approve the request.
5. In Approved Jobs, select the registered printer and choose Send to printer. The paired agent submits the job to the operating system.
6. Use the owner audit history to review the release. For separate sessions on one computer, use separate browser profiles or private windows.

## Verify the local build

Run mvn verify in the backend directory and npm.cmd run build in the frontend directory. With both services running and Microsoft Edge installed, the browser acceptance test runs from the frontend directory using PowerShell.

    $env:LOCAL_VERIFY_ADMIN = [Net.NetworkCredential]::new('', (Import-Clixml '../i think project/.local/local-admin.xml')).Password
    try { node tests/local-workflow.cjs } finally { Remove-Item Env:LOCAL_VERIFY_ADMIN }

The test registers unique local test accounts, activates the shop in the administrator portal, uploads a PNG, creates a policy, submits and approves a shop request, and verifies that the released PDF is available. It also checks refresh-token rotation. Test accounts and audit records remain in the application database. The test does not send a job to a physical printer.

## Convert DOCX locally

The Windows launcher uses Ubuntu in WSL. The converter requires libreoffice-writer, bubblewrap and fonts-liberation in that distribution. The backend runs the conversion with networking disabled, read-only system files and a temporary in-memory filesystem. The worker receives the DOCX on standard input and returns a PDF on standard output. The stored original stays encrypted. Documents that rely on unavailable fonts can render differently from Word.

## Register and operate a local print workstation

1. From the backend directory, run `.\Print-Agent.ps1` to list printers known to Java.
2. In the administrator portal, open Print Shops and select Active. Choose Register printer for the appropriate shop. Enter the exact printer name and copy the one-time pairing secret.
3. Run `.\Print-Agent.ps1 -Printer "Your printer name"` on the same Windows machine as the API. Paste the pairing secret into the hidden prompt. Leave the agent running while it processes jobs.
4. In the shop portal, open Approved Jobs, choose the registered printer and select Send to printer. The agent has two minutes to collect the job. It checks the signed payload, printer name and release deadline before submitting one copy.
5. Recent printer deliveries records the outcome. SPOOLED means Windows accepted the print submission. A hardware fault after this point must be checked in the Windows print queue. A claimed job without a callback needs manual reconciliation before a new release is authorized.

For local verification with Microsoft Print to PDF, SECURE_PRINT_PDF_OUTPUT may point to an existing output directory. The agent saves each virtual printer result under its unique job ID. This option applies only to that virtual printer.

## Verify editing, conversion and the registered agent

Run the following from the backend directory with the local API running, Microsoft Print to PDF installed, and Python requests available.

    $env:LOCAL_VERIFY_ADMIN = [Net.NetworkCredential]::new('', (Import-Clixml '.local/local-admin.xml')).Password
    try { python tests/local_device_workflow.py } finally { Remove-Item Env:LOCAL_VERIFY_ADMIN }

This test creates unique accounts and synthetic documents, checks the pending and active states of an edited PDF form, and routes a DOCX through the real conversion service and Windows spooler. It checks that browser release is refused while delivery is reserved for the device and verifies the resulting PDF in .local/agent-output. The frontend acceptance test also decodes the actual policy QR using synthetic camera frames in Edge.
