# PrintShare | Windows run and presentation guide

Use **A** for the prepared laptop, **B** for a fresh checkout, then **C** for the presentation. These are separate setups. Use synthetic documents only. The Windows test queue writes a temporary PDF and verifies it. It does not produce paper.

## A. Present on this laptop

### 1. Open the prepared instance

Visit [PrintShare sign in](http://127.0.0.1:3002/login). Use **127.0.0.1** consistently. The API listens on 18080 and a separate MySQL instance on 13307 holds the walkthrough data. Leave the older services on 3000, 8080 and 3306 alone.

In Windows PowerShell, before sharing your screen, run

~~~powershell
Set-Location 'C:\Users\yujesh\Desktop\secure print projj'
powershell.exe -NoProfile -ExecutionPolicy Bypass -File '.\i think project\.local\tour\tour.ps1' logins
~~~

This prints the three locally generated passwords. Close the terminal before presenting. The protected files belong to the Windows account that created them. The launcher, database, sample and credentials are private to this checkout and excluded from Git. For another PC follow B.

| Window | Email | Expected landing page |
|---|---|---|
| Chrome normal | user@example.test | Your print activity |
| Chrome Incognito | shop@example.test | Print shop |
| Edge normal | admin@secureprint.local | Administrator overview |

Use separate browser profiles because tabs can share refresh cookies. Select **Sign In**. Leave the authenticator field blank for this isolated local setup only. The shop is already approved and paired. Under Scan or enter code check that **Microsoft Print to PDF** is available. A completed Walkthrough.pdf receipt from the startup check is expected.

For the file picker use `C:\Users\yujesh\Desktop\secure print projj\i think project\.local\tour\sample.pdf`. This synthetic single-page form contains the word Original. Your local source file stays on disk after server cleanup. For a more visible example print a short page of invented text to a PDF using the browser's Save as PDF option.

### 2. Check or restart after a reboot

~~~powershell
curl.exe -s -o NUL -w "%{http_code}" http://127.0.0.1:3002/login
curl.exe -s -o NUL -w "%{http_code}" http://127.0.0.1:18080/ready
Get-NetTCPConnection -State Listen -LocalPort 13307,18080,3002 |
  Select-Object LocalPort,OwningProcess
~~~

Expect 200, 204 and three listeners. If healthy and the printer is ready, skip to C. Start only missing components. In each of four new Windows PowerShell windows run these two lines first.

~~~powershell
Set-Location 'C:\Users\yujesh\Desktop\secure print projj\i think project'
$run = '.\.local\tour\tour.ps1'
~~~

Run one command per window in order. Keep each open.

| Order | Command | Wait for |
|---|---|---|
| 1 | `powershell.exe -NoProfile -ExecutionPolicy Bypass -File $run db` | ready for connections on 13307 |
| 2 | `powershell.exe -NoProfile -ExecutionPolicy Bypass -File $run api` | Started SecurePrintApplication and readiness 204 |
| 3 | `powershell.exe -NoProfile -ExecutionPolicy Bypass -File $run web` | Vite shows 127.0.0.1 on port 3002 |
| 4 | `powershell.exe -NoProfile -ExecutionPolicy Bypass -File $run agent` | Local virtual printer and fresh printer status in the shop |

This launcher uses the prepared build `.local\p51c\target\secure-print-0.0.1-SNAPSHOT.jar`. For code changes use B and rebuild. Do not rerun account setup or pair a second agent with the same queue. Logs from the initial background launch are under `.local\tour` in the backend folder, including api.log and agent.log. Foreground restarts write to the terminal.

### 3. Stop safely

Finish outstanding jobs and wait for the deletion receipt. In foreground windows stop agent, web and API with Ctrl+C. For the original hidden processes, open Task Manager Details, enable Command line and identify the PowerShell parents running `tour.ps1 agent`, `tour.ps1 web` and `tour.ps1 api`. End only those process trees in that order after jobs have settled. Never stop all Java or Node processes. From the backend folder shut down the isolated database gracefully.

~~~powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\.local\tour\tour.ps1 stopdb
~~~

Do not delete .local or its XML files. They protect the keys and pairing needed on restart.

## B. Set up a fresh Windows checkout

Use a dedicated development account and an empty database. These instructions use the standard 3000 and 8080 ports. Check that both are free. This path is independent of the laptop launcher.

1. For a Git checkout install Git. For both paths install JDK 21, Maven 3.9+, Node 24 with npm, MySQL Server with command-line client and Windows PowerShell. Enable Microsoft Print to PDF in Windows Features. Start MySQL and Print Spooler. Internet is needed for the initial dependency downloads. The PDF exercise needs no external SMTP account or Office conversion.
**Where to get the tools** — use a Windows installer for [JDK 21](https://adoptium.net/temurin/releases/?version=21), [Node.js](https://nodejs.org/), [MySQL Community Server](https://dev.mysql.com/downloads/mysql/) and optionally [Git](https://git-scm.com/downloads). Extract the [Maven binary ZIP](https://maven.apache.org/download.cgi) to a permanent tools folder. In Windows search for “Edit environment variables for your account”. Add Maven's bin folder and the MySQL Server bin folder to your user Path if the commands are missing. JAVA_HOME should point to the JDK folder above bin. Reopen PowerShell. During MySQL setup configure a local server on port 3306 and keep its administrator password private. To enable the virtual printer, search Windows for “Turn Windows features on or off” and select Microsoft Print to PDF. You need no physical printer for this exercise.

2. Clone and check prerequisites. If you extracted PrintShare-source.zip, open the extracted PrintShare folder in PowerShell and skip BOTH the git clone and Set-Location Secure-Document-Sharing lines. Start at java -version. The GitHub clone may omit local-only additions such as the optional display. Open all subsequent terminals in the repository root.

~~~powershell
git clone https://github.com/yuesh02/Secure-Document-Sharing.git
Set-Location Secure-Document-Sharing
java -version
mvn -version
node -v
npm.cmd -v
mysql.exe --version
Get-Service Spooler
Get-Printer -Name 'Microsoft Print to PDF'
mysql.exe -u root -p
~~~

3. At the MySQL prompt run the following once. Store the generated password privately. If the database already exists, stop and choose a fresh name throughout. Never baseline someone else's database.

~~~sql
CREATE DATABASE printshare_lab CHARACTER SET utf8mb4;
CREATE USER 'printshare_lab'@'127.0.0.1' IDENTIFIED BY RANDOM PASSWORD;
GRANT ALL ON printshare_lab.* TO 'printshare_lab'@'127.0.0.1';
exit
~~~

4. **Terminal 1** starts Spring Boot. Use a clean shell without production environment variables. Enter the generated database password when prompted. Start-Local creates protected local secrets, runs Maven package including tests and launches the JAR. Flyway creates the schema. Wait for startup.

~~~powershell
Set-Location '.\i think project'
$env:DB_URL='jdbc:mysql://127.0.0.1:3306/printshare_lab'
$env:DB_USERNAME='printshare_lab'
$env:DB_PASSWORD=[Net.NetworkCredential]::new('',(Read-Host 'Database password' -AsSecureString)).Password
$env:SPRING_PROFILES_ACTIVE='local'
$env:CORS_ALLOWED_ORIGIN='http://localhost:3000'
$env:SECUREPRINT_PORTAL_URL='http://localhost:3000'
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Start-Local.ps1
~~~

5. **Terminal 2** checks readiness and starts React. Open [the standard portal](http://localhost:3000/login).

~~~powershell
curl.exe -s -o NUL -w "%{http_code}" http://localhost:8080/ready
Set-Location '.\printshare frontend'
npm.cmd ci
$env:VITE_API_BASE_URL='http://localhost:8080'
npm.cmd run dev -- --host localhost --port 3000 --strictPort
~~~

6. **Terminal 3** displays the generated admin password privately. Use admin@secureprint.local. This assumes the default local bootstrap without an existing admin override.

~~~powershell
Set-Location '.\i think project'
[Net.NetworkCredential]::new('',(Import-Clixml .\.local\local-admin.xml)).Password
~~~

7. Register a User and a Print Shop in separate browser profiles. Use distinct synthetic email addresses and strong passwords. Local default signup works without email verification. Sign in as admin, open **Print shops**, find the correct shop and select Approve then **Approve shop**. Sign in as the shop.
8. In admin **Print shops** select **Register printer** for that shop. Enter the exact Windows queue name `Microsoft Print to PDF`. Keep the one-time pairing code private. Within five minutes run the following in Terminal 3, enter the code at the prompt and leave the process running.

~~~powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Print-Agent.ps1 -VirtualTest -ApiUrl http://127.0.0.1:8080 -Pair
~~~

9. Refresh the shop printer selector. For subsequent starts repeat steps 4 and 5, skipping npm ci if dependencies are unchanged. In Terminal 3 enter the backend directory and run the same agent command **without -Pair**. Stop using Ctrl+C as in A. Leave the shared MySQL Windows service alone.

## Optional projector display for setup A

Open [Virtual printer](http://127.0.0.1:3003/) beside the shop window before dispatch. This local display works with the prepared walkthrough on this PC. It needs Python 3, the MySQL client and the current Windows user's protected walkthrough credentials. If port 3003 is not already serving the display, run this in a separate PowerShell window from the repository root.

~~~powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\tools\Show-Printer.ps1
~~~

1. Check **Printer ready**. The display follows the virtual queue for shop@example.test. A previously completed delivery stays visible until the next job arrives.
2. In the shop select **Send to printer**. Point out the changed job number and copy count in Recent deliveries.
3. After Windows accepts the job, the display automatically illustrates the recorded delivery at a slower pace. The animation uses a generic sheet. The steps show the delivery sequence, not measured stage durations. With reduced motion enabled, use **Replay last delivery** manually.
4. Wait for the live deletion check. A policy with copies left may stay open. Use a one-copy allowance and release one copy for this demonstration.
5. Replay as needed. This only animates the display. It cannot submit a job. Stop a foreground display with Ctrl+C. For the original background session identify the PowerShell process running tools\Show-Printer.ps1 and end only that process tree before shutting down the walkthrough database.

The display reads local job metadata without a browser login. Use this only on the isolated test PC with synthetic jobs. Do not expose this port or use a customer database.

## C. Demonstrate the application in 6 to 8 minutes

**Opening line** — “A customer wants a shop to print a PDF once. The shop operator needs permission to send that job to a particular printer without receiving a downloadable original.”

1. **Establish trust (admin, 45 seconds).** Open Print shops. Show the approved shop and paired workstation. Explain that the shop account and the workstation credential have separate permissions. On the prepared laptop skip registration and revocation. Show the Users and Documents lists briefly.
2. **Create access (user, 1 minute).** Open My documents → New print. Select the sample PDF and choose Upload & Continue. Choose **Review each request**, one copy and a short expiry such as 15 minutes. Create print code. Show the QR and copy the manual code. Treat both as sensitive. They draw from the same allowance.
3. **Request (shop, 1 minute).** Open Scan or enter code. Enter the customer code, choose Microsoft Print to PDF, one copy, all pages and printer defaults. Submit print request. Show the pending request in Requests. The shop has no original PDF download. To show scanning instead, display the QR on a second screen and grant camera access. Do not submit twice.
4. **Approve (user, 45 seconds).** Open Approvals. Compare the shop, printer, number of copies and settings with the request. Choose Approve → Confirm approval. Explain that the user could reject an unexpected request.
5. **Dispatch (shop, 45 seconds).** Open Print jobs. Choose Send to printer once. Refresh if necessary. Watch the queue change to **Sent to printer**. Windows submission is the observable event. A spool acknowledgement cannot prove physical collection.
6. **Prove closure (user, 1 minute).** Open Overview and find the latest receipt. Wait for **Deletion complete**. Check zero remaining copies and the Activity timeline. In the shop try the same code again. No further authorized copy should be released. In admin open Audit log and Documents to distinguish retained event metadata from deleted content.
7. **Show the faster path (2 minutes).** Use a fresh upload. Choose **Approve in advance**, select the approved shop and printer, use one copy and defaults. Optionally enable **Allow a first-page preview** only with synthetic content. Create the code. In the selected shop enter it, select the matching printer, preview if permitted, match all settings and submit. Expect Approved in advance. Send once and check a new receipt. A preview discloses visible content and can be captured. Keep it disabled for sensitive material.
8. **Close** — “The authorization limits release, the agent separates printing from the browser, and the receipt records what the system actually observed.”

### Optional questions from the audience

- **What if the code leaks?** Use a fresh manual request and reject it. For advance approval show why the shop, printer and settings must match. Never use real customer data to demonstrate this.
- **What if access expires?** Make a new short-lived policy and leave it unused. After its displayed deadline try the code. Access should end before asynchronous cleanup finishes. An upload abandoned before policy creation has a separate 24-hour threshold.
- **What if printing is uncertain?** Show the admin delivery review entry point. If a delivery is under review, check the Windows queue and operator evidence before recording a decision. Never resend just because a screen timed out. Do not manufacture a failure on a real printer.

## Troubleshooting during a presentation

| Symptom | First action |
|---|---|
| Login page loads but sign-in fails | Check /ready and the browser Network tab. Verify the API port, exact host and separate browser profiles. Restart Vite after changing its environment. |
| Port already occupied | Check the owning PID. Reuse a healthy session or use the other complete setup. Do not mix its browser and API. |
| No printer | Check spooler, queue name, shop approval, agent terminal and pairing. A heartbeat older than one minute is stale. Refresh after the next report. |
| Pairing denied | Check the matching API origin and queue. Get a fresh code from admin if expired or used. Only replace a credential deliberately. |
| Waiting for approval | Check the owner's Approvals and the shop's Requests. Exact authorization requires matching settings. |
| Queue time elapsed | Inspect job state and agent logs before deciding what to do. A queued release has a two-minute window. Escalate unknown outcomes. |
| Receipt still pending | Check outstanding deliveries and the cleanup worker. Wait through a cleanup cycle. Never edit the database to force success. |
| MySQL or Flyway failure | Confirm the correct schema and grants. Preserve logs and keys. Do not drop tables or edit applied migrations. |

## Evidence from the prepared session

The portal returned HTTP 200 and readiness returned 204. All three sign-ins reached their role dashboards in Edge. An API-driven PDF run retrieved a PNG QR, used the manual code, reached PENDING, was approved and dispatched, and reached SPOOLED. The Windows agent logged “Virtual queue output verified: 1 page(s).” The receipt reported cleanupComplete true, accessClosed true and remaining 0.

NOT VERIFIED in this session — clean-clone setup, reboot, physical printing, camera scanning, the full click-by-click presentation, advance approval, expiry and recovery scenarios, SMTP and public deployment. See [developer guide](07%20Developer%20handbook.md) for the implementation and regression tests.
