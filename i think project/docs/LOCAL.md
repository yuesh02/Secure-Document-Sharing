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

Follow [the Windows runbook](../../Project%20Documentation/WINDOWS_RUNBOOK.md#5-demo-workstation-terminal-three) for the one-time code, virtual test, device revocation and physical service. The launcher with no arguments lists Java queues. Only the explicit virtual test accepts a loopback HTTP API.

Use the following from the backend folder with the frontend dependencies installed. It uses synthetic data and isolated MySQL instances. The test requires Edge and Microsoft Print to PDF. The virtual queue processes a real signed job and validates its rendered page count before acknowledging submission.

~~~powershell
mvn -B package
python tests/local_copy_quota.py --workflow
~~~
