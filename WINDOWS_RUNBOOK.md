# Run PrintShare on this Windows PC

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

If Microsoft Print to PDF is online in the shop portal, reuse it. Otherwise run the paired agent:

```powershell
Set-Location 'C:\Users\yujesh\Desktop\secure print projj\i think project'
$env:SECURE_PRINT_API_URL = 'http://localhost:8080'
$env:SECURE_PRINT_DEVICE_SECRET = [Net.NetworkCredential]::new('', (Import-Clixml '.\.local\demo-printer-secret.xml')).Password
$env:SECURE_PRINT_PDF_OUTPUT = [IO.Directory]::CreateDirectory((Join-Path $PWD '.local\demo-printer-output')).FullName
java '-Dloader.main=com.secureprint.agent.PrintAgent' -cp 'target/secure-print-0.0.1-SNAPSHOT.jar' org.springframework.boot.loader.launch.PropertiesLauncher 'Microsoft Print to PDF'
```

Build the API and agent together using mvn package before first use. On another workstation, enroll its printer from the Admin portal and use Install-Agent.ps1 with -Printer and -ApiUrl to pair it.

## 6. Demonstrate one complete print

1. **User:** Open My Documents, upload a sample PDF and set the copy allowance and expiry. Enable shop preview if desired. Copy the manual code or show the QR.
2. **Print Shop:** Open Scan / Enter Token, enter the code or scan the QR, choose the online printer, settings and copies, then submit. Preview first page works when the owner has enabled it.
3. **User:** Open Pending Approvals and approve the displayed printer, version, settings and copies. For advance approval, use Preauthorize job on the document before the shop submits the matching request.
4. **Print Shop:** Open Approved Print Jobs and choose Send to printer. The agent writes the virtual output to the folder below.
5. **User:** In My Documents select Show print receipts. Check the release, remaining quota and cleanup state. For a cleanup demonstration, use a one-copy allowance and release one copy.

```powershell
explorer.exe 'C:\Users\yujesh\Desktop\secure print projj\i think project\.local\demo-printer-output'
```

## 7. Run verification

```powershell
Set-Location 'C:\Users\yujesh\Desktop\secure print projj\i think project'
mvn -B package
python tests/local_copy_quota.py --workflow
```

The workflow harness needs local MySQL command-line tools, Python requests, Edge, installed frontend dependencies and Microsoft Print to PDF. It creates a disposable database and synthetic accounts. Run it after packaging. In the frontend directory, run npm.cmd run lint and npm.cmd run build.

## 8. Stop or troubleshoot

For foreground commands, press Ctrl+C in the agent, frontend and backend terminals. For background instances, inspect the process paths and command lines first:

```powershell
Get-NetTCPConnection -State Listen | Where-Object LocalPort -in 3000,8080 | Select-Object LocalPort,OwningProcess
Get-CimInstance Win32_Process | Where-Object { $_.Name -in 'java.exe','node.exe' -and $_.CommandLine -match 'secure-print|PrintAgent|vite' } | Select-Object ProcessId,CommandLine
```

After identifying the specific PrintShare process, use `Stop-Process -Id <process-id>`. Allow active print jobs to finish first. For a failed API startup, inspect the newest API log in the backend .local directory. A missing printer usually means the shop has no enrolled device. An offline printer means its paired agent has stopped reporting heartbeats. If the portal loads but sign-in fails, check /ready and the frontend API URL.
