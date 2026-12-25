# Run PrintShare on this Windows PC

## Administrator authenticator setup

The packaged API requires administrator MFA by default, including when no profile is selected. The demo profile is blocked. Only the single explicit `local` profile with `SERVER_ADDRESS=127.0.0.1` permits password-only admin access and logs **ADMIN MFA DISABLED** when the secret is absent. Start-Local.ps1 selects local if no active profile was set. Never publish or reverse-proxy that launcher.

For a hosted installation set `SPRING_PROFILES_ACTIVE=production`. Supply ADMIN_EMAIL, ADMIN_PASSWORD, DB_USERNAME, DB_PASSWORD, DB_URL, JWT_SECRET, APP_MASTER_KEY and SECUREPRINT_ADMIN_TOTP_HEX through private configuration before starting the JAR. Generate independent random credentials. Use at least 16 characters each for the admin and database passwords, 32 or more random bytes encoded as Base64 for the JWT secret and exactly 32 random bytes encoded as Base64 for the master key. Provide RESEND_API_KEY and SECUREPRINT_MAIL_FROM when enabling verification. Missing or rejected secrets stop startup before migrations. Correct the named setting privately.

Existing accounts keep their stored password hashes. Changing ADMIN_PASSWORD alone does not rotate an existing password. Before moving an existing installation, revoke previous admin sessions, rotate exposed passwords and preserve backups of the database, storage and keys. If a retired key is rejected, migrate the wrapped document keys in an isolated environment first. Replacing a master key without migrating can permanently prevent document recovery.

For the single configured administrator, use a trusted authenticator with time-based codes (SHA-1, six digits, 30 seconds). Generate a random 20-byte or longer secret in a trusted password manager. Enroll the authenticator with the Base32 representation and store the **same bytes** as hexadecimal in the API environment. Keep both representations private. To convert a Base32 enrollment key without printing it, run this in the API terminal before Start-Local.ps1.

```powershell
$env:ADMIN_EMAIL = Read-Host 'Existing administrator email'
$env:SECUREPRINT_ADMIN_TOTP_HEX = python -c "import base64,getpass; s=''.join(getpass.getpass('Authenticator Base32 key: ').split()).upper().rstrip('='); print(base64.b32decode(s+'='*(-len(s)%8)).hex())"
if ($LASTEXITCODE -ne 0 -or $env:SECUREPRINT_ADMIN_TOTP_HEX -notmatch '^([a-fA-F0-9]{2}){20,}$') { throw 'Invalid authenticator key. Stop before launching.' }
```

For first-time seeding, also set ADMIN_PASSWORD privately before starting the API. Existing users are not reset by the seeder. Keep the same secret in protected configuration for each restart. Confirm the startup message **Admin MFA enabled**. Sign in with the configured email, password and a fresh code. A reused code is rejected. Keep both clocks synchronized. If the startup warning appears unexpectedly, stop the service and correct its environment before accepting sign-ins.

## Temporary PDF lifecycle

New temporary PDFs with no policy are abandoned after 24 hours. Revocation, expiry or exhausted copies close access. The cleanup task removes the key and queues encrypted files for deletion, with retries. Unconfirmed releases wait for review. Earlier non-temporary documents retain their original retention treatment. A reissue request on the receipt requires new authorization from the owner and never restores spent copies. A virtual printer output PDF is separate from server storage.

Open http://localhost:3000/login for the User, Print Shop and Admin portals. The account role selects the dashboard. These commands assume the existing secure_print MySQL database, saved Windows credentials and enrolled Microsoft Print to PDF queue on this machine.

## 1. Check prerequisites

Open PowerShell in the repository. Each terminal below starts from this folder.

```powershell
Set-Location 'C:\Users\yujesh\Desktop\secure print projj'
java -version
mvn -version
node --version
npm.cmd --version
Get-Service -Name 'MySQL*'
Get-Printer -Name 'Microsoft Print to PDF'
```

Use Java 17 or later with the Java 17 project, Maven, and Node 22. Start the local MySQL service if stopped. Get its exact name from the command above, then run `Start-Service -Name <service-name>` in an elevated PowerShell. The backend expects MySQL on 127.0.0.1:3306. Keep the existing master key and storage directory together so existing documents remain decryptable.

## 2. Backend (terminal one)

Check whether the API is already running before starting another copy.

```powershell
curl.exe -i http://localhost:8080/ready
```

HTTP 204 means the API can query the database. To start the current packaged build on this PC:

```powershell
Set-Location 'C:\Users\yujesh\Desktop\secure print projj\i think project'
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Start-Local.ps1 -VerifiedJar target/secure-print-0.0.1-SNAPSHOT.jar
```

The launcher uses DB_USERNAME (or DB_USER) and DB_PASSWORD from the environment. If missing, set them in this terminal before running the launcher:

```powershell
$env:DB_USERNAME = Read-Host 'Local MySQL user'
$env:DB_PASSWORD = [Net.NetworkCredential]::new('', (Read-Host 'Local MySQL password' -AsSecureString)).Password
```

To build and run current source after editing, stop the running API and use the same launcher without `-VerifiedJar`. It runs Maven tests, packages the backend and starts the jar in target. Flyway applies pending local migrations on startup. Back up existing data before applying new schema changes.

## 3. Frontend (terminal two)

```powershell
Set-Location 'C:\Users\yujesh\Desktop\secure print projj\printshare frontend'
# Run npm.cmd ci on first checkout or after dependency changes.
npm.cmd run dev -- --host 127.0.0.1
```

The local frontend uses VITE_API_BASE_URL=http://localhost:8080 in its .env file. Open http://localhost:3000/login. To check the frontend separately:

```powershell
curl.exe -I http://localhost:3000/login
npm.cmd run lint
npm.cmd run build
```

## 4. Get the three demo logins

```powershell
Set-Location 'C:\Users\yujesh\Desktop\secure print projj\i think project'
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\.local\Show-PortalLogins.ps1
```

The window lists each role, email and password. Open separate browser profiles or private sessions for the customer, shop and administrator. The saved credentials are protected by this Windows account.

## 5. Demo workstation (terminal three)

Use synthetic PDFs only. Start the API with the local launcher. In Admin → Print shops → Active, choose Register printer and enter **Microsoft Print to PDF**. Save the device ID for revocation. Enter the five-minute code at the hidden prompt in a new terminal. Do not put the code into command history.

~~~powershell
Set-Location 'C:\Users\yujesh\Desktop\secure print projj\i think project'
.\Print-Agent.ps1 -VirtualTest -ApiUrl http://127.0.0.1:8080 -Pair
~~~

On subsequent starts omit -Pair. The launcher saves a Windows user-protected credential under .local. A missing, expired or already-used code requires a new registration. Revoke the previous device before replacing it. The long-lived credential never appears in the administrator portal. Refresh the shop page after the agent reports its queue. Keep the terminal running and stop it with Ctrl+C after jobs finish.

The virtual path prints through Windows, verifies the actual output page count and removes the temporary PDF. The disposable automated test retains one synthetic fixture until its temporary directory is cleaned up. A physical queue reports Windows submission only. Queue acceptance cannot prove paper delivery.

## 6. Demonstrate one complete print

Use separate browser profiles for the owner, shop and administrator. Use only a synthetic document with the virtual printer. The virtual driver temporarily writes a PDF on this PC.

1. As administrator, open **Print shops** to approve the shop. Under **Active**, select **Register printer** if needed. Pair the workstation using the displayed code. Start the agent as described above.
2. As the owner, open **New print**, choose a PDF and select **Upload & Continue**. Set the copy limit and expiry in minutes. For the deletion demo, use one copy.
3. Leave manual review selected, or choose **Choose a shop and approve in advance**. In advance mode select the shop, printer and print options. First-page preview is optional. Select **Create print code** and share the QR or manual code privately.
4. As the shop, open **Scan or enter code**. Scan the QR or enter the manual code. Select the enrolled printer, copy count and settings. A preview requires both owner permission and authorization for that shop. Submit the request.
5. For manual review, open **Approvals** as the owner. Verify the shop, document version, printer, settings and copies, then confirm. An exact match for an advance authorization needs no additional approval.
6. As the shop, open **Print jobs** and choose **Send to printer**. Check the recent delivery status. Queue acceptance does not confirm paper output.
7. As the owner, check **Print receipts** on Overview or My documents. Verify remaining copies and deletion status. If the outcome is unknown, have the administrator check the actual queue before using **Resolve printer delivery**. A reissue requires new owner authorization.

### Managed physical queue

Run the service installer only on a managed Windows workstation with an approved machine-wide queue, a trusted JDK 17 or later, .NET Framework 4.8 and a trusted HTTPS origin. Do not allow file, fax or virtual queues in SECUREPRINT_APPROVED_PRINTERS. The server blocks common virtual names outside local mode. Driver names alone do not establish hardware trust.

From the backend folder in PowerShell run the following with the actual server origin and queue. The first check compiles the service and discovers the queue under the current user. Installation requires an administrator terminal. Register the exact name in Admin before installation and enter its one-use code. Keep only one service for this workstation.

~~~powershell
$origin = Read-Host 'HTTPS API origin'
$queue = Read-Host 'Exact printer name'
.\Install-Agent.ps1 -ApiUrl $origin -Printer $queue -ValidateOnly
.\Install-Agent.ps1 -ApiUrl $origin -Printer $queue
Get-Service PrintShareAgent
~~~

The service starts automatically after the Spooler, runs as LocalService and stores a machine-protected credential under Program Files with restricted ACLs. The device needs permission to access the machine queue. A user's mapped network printer might be invisible to the service. Confirm that the queue appears online before authorizing a job. Disable any previous PrintShare Agent sign-in shortcut before switching. Confirm service startup before login after a reboot. Use a synthetic job to check actual page range, colour, duplex and copy count against paper. These hardware checks are pending.

On loss of power, a pending journal entry reports an uncertain outcome on restart. A submitted marker retries the acknowledgement. Never blindly resend an uncertain job. For retirement or a failed install, revoke the device ID, stop the service and review pending jobs before removing the service with sc.exe delete PrintShareAgent. Preserve unresolved journal entries. Remove the retired protected directory only after review. Reinstallation requires a fresh pairing code.

## 7. Run verification

```powershell
Set-Location 'C:\Users\yujesh\Desktop\secure print projj\i think project'
mvn -B package
python tests/local_copy_quota.py --workflow
```

The workflow harness needs local MySQL command-line tools, Python requests, Edge, installed frontend dependencies and Microsoft Print to PDF. It creates a disposable database and synthetic accounts. Run it after packaging. In the frontend directory, run npm.cmd run lint and npm.cmd run build.

To repeat the desktop and mobile screenshots during that disposable workflow, run the following from the backend folder. The browser test masks the QR image and manual code. Use a private directory outside version control.

```powershell
$env:PRINTSHARE_SCREENSHOTS = [IO.Directory]::CreateDirectory((Join-Path $PWD '.local\screens')).FullName
python tests/local_copy_quota.py --workflow
Remove-Item Env:PRINTSHARE_SCREENSHOTS
```

The browser test uses a synthetic camera stream and checks both manual approval and a two-copy advance grant. The native agent test uses Microsoft Print to PDF. Physical printer acceptance and real camera permissions must be checked separately.

## 8. Stop or troubleshoot

For foreground commands, press Ctrl+C in the agent, frontend and backend terminals. For background instances, inspect the process paths and command lines first:

```powershell
Get-NetTCPConnection -State Listen | Where-Object LocalPort -in 3000,8080 | Select-Object LocalPort,OwningProcess
Get-CimInstance Win32_Process | Where-Object { $_.Name -in 'java.exe','node.exe' -and $_.CommandLine -match 'secure-print|PrintAgent|vite' } | Select-Object ProcessId,CommandLine
```

After identifying the specific PrintShare process, use `Stop-Process -Id <process-id>`. Allow active print jobs to finish first. For a failed API startup, inspect the newest API log in the backend .local directory. A missing printer usually means the shop has no enrolled device. An offline printer means its paired agent has stopped reporting heartbeats. If the portal loads but sign-in fails, check /ready and the frontend API URL.
