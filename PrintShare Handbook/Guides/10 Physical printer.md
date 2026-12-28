# Connect a real printer to PrintShare

**Status — hardware printing is NOT VERIFIED.** The Windows agent includes a physical printing path. A USB, Ethernet or Wi-Fi printer is a candidate if its Windows driver exposes a queue that Java and the Windows service can use. Connecting a cable alone will not switch the current demo to paper.

Use this checklist on a managed Windows PC with permission to install a service. Start with one fictional page. The first Windows test page and the first PrintShare job both use real paper.

## 1. Understand the handoff

~~~text
Customer uploads PDF and sets copy and time limits
    ↓
Shop requests a print and the owner authorizes it
    ↓
Shop sends the approved request to the queue
    ↓
Windows agent collects the release from the HTTPS API
    ↓
Windows spooler sends it to the selected physical printer
    ↓
Operator checks the paper and owner checks the receipt
~~~

The application has three browser roles. The workstation runs a background program called PrintShareAgent. The optional animated printer on port 3003 only follows the prepared virtual queue. It cannot route a physical job or confirm paper output.

## 2. Install and test the printer in Windows

1. Turn on the printer, load paper and check ink or toner. Connect USB to the workstation or connect the network printer to a network the workstation can reach.
2. Open Windows Settings → Bluetooth & devices → Printers & scanners → Add device. Install the manufacturer's driver if required.
3. Select the printer → Printer properties → Print Test Page. Confirm the sheet actually comes out. Resolve driver, connection, paper and queue errors before continuing.
4. Install the queue for the whole machine. A printer mapped only to your personal Windows account may be invisible to the service, which runs as LocalService.
5. Open Windows PowerShell on the printer PC and run

~~~powershell
Get-Service Spooler
Get-Printer | Format-Table Name, DriverName, PortName, PrinterStatus -AutoSize
~~~

Expect the spooler to be Running. Copy the exact **Name**, including spaces and capitalization. Use the physical queue. Avoid Microsoft Print to PDF, OneNote, XPS and fax queues.

## 3. Prepare the backend and HTTPS

**This is the main difference from the laptop walkthrough.** The current HTTP API on port 18080 and the browser on port 3002 are for the isolated demo. The physical installer needs a trusted HTTPS API origin. Do not simply change http to https or use the frontend URL.

- For an existing HTTPS installation, get its API origin from the server administrator. It should contain only the scheme, hostname and optional port. Do not include /ready, /api, credentials or a query string.
- If you only have the HTTP walkthrough, arrange an HTTPS endpoint first. A private, trusted HTTPS setup on the same computer or network can be used without public deployment. The certificate must match the hostname and be trusted by Windows and the Java runtime used by the service. See the project root files DOCKER.md and RELEASE.md for the repository's HTTPS configuration. Keep the local walkthrough private. Do not expose its database or forward its HTTP port to the internet.
- The portal and the agent must use the same backend and database. A successful login to the demo portal will not register a printer on a different server.

On the **backend machine**, set `SECUREPRINT_APPROVED_PRINTERS` to the exact queue name in the backend's startup configuration. For a backend launched from PowerShell, enter the following in the same terminal before the normal backend start command.

~~~powershell
$env:SECUREPRINT_APPROVED_PRINTERS = Read-Host 'Exact physical printer queue name'
~~~

For several approved queues, enter their names separated by semicolons. Preserve existing approved physical queues when updating the list. For a Windows service or container, update its environment configuration instead. Restart the backend only after outstanding jobs have settled. The variable in one terminal does not change an already running server.

On the **printer workstation** verify the API. Keep this PowerShell window open for the next steps.

~~~powershell
$origin = (Read-Host 'Trusted HTTPS API origin').TrimEnd('/')
$queue = Read-Host 'Exact Windows printer name'
Get-Printer -Name $queue
curl.exe -sS -o NUL -w "%{http_code}" "$origin/ready"
~~~

Expect the intended printer and HTTP **204**. Stop on a certificate error, 000, redirect or unexpected response. Do not disable certificate checks. This probe proves the endpoint responds. The agent must still establish its own trusted connection.

## 4. Build and check the agent before pairing

Use a trusted JDK 17 or later, Maven, Windows PowerShell and .NET Framework 4.8. Use the matching backend and agent release. Open **Windows PowerShell as Administrator** for installation. If you opened a new terminal, repeat the origin and queue prompts above. On this laptop use the path below. On a different machine substitute your extracted project's backend directory.

~~~powershell
Set-Location 'C:\Users\yujesh\Desktop\secure print projj\i think project'
java -version
mvn -version
Get-Service PrintShareAgent -ErrorAction SilentlyContinue
~~~

If PrintShareAgent already exists, stop here and inspect the existing installation with the administrator. This installer supports one service of that name. Do not overwrite a paired service or delete its journal. Avoid rebuilding over a JAR that is in use.

~~~powershell
mvn -B package
~~~

Wait for BUILD SUCCESS. Then run the preflight in the same terminal.

~~~powershell
.\Install-Agent.ps1 -ApiUrl $origin -Printer $queue -ValidateOnly
~~~

Expected output from the script

~~~text
Agent jar, queue and service executable verified. No service installed.
~~~

This checks the build, Java queue visibility and service executable. It does not pair the device, test a physical print or prove the service account can reach the printer. Do not use the virtual test switch for physical hardware.

## 5. Approve the shop, register the printer and pair

1. Sign in to the correct portal as Admin. Open Print shops. Verify the shop's identity and approve it if pending.
2. Choose Register printer for that shop. Enter the same exact queue name. Generate the one-time workstation pairing code. This is separate from the customer print code.
3. Within five minutes, run the following in the elevated PowerShell window used for preflight. Enter the code privately when prompted. Never paste it into the command itself, documentation or screenshots.

~~~powershell
.\Install-Agent.ps1 -ApiUrl $origin -Printer $queue
Get-Service PrintShareAgent
Get-CimInstance Win32_Service -Filter "Name='PrintShareAgent'" |
  Select-Object Name, State, StartMode, StartName
~~~

The installer protects the device credential, configures delayed automatic startup and starts the service. Expect Running. Confirm a recent ready status in the shop's printer selector. A running service alone is insufficient. Do not start a second console worker for the same queue.

If installation stops during pairing, check whether the service was already created before retrying. The installer creates the service before exchanging the code. Ask the administrator to inspect the incomplete installation and revoke any unintended enrollment. Reuse of a spent code will fail.

## 6. Make the first physical print

1. Open Examples → Practice form.html in the handbook. Press Ctrl+P, choose Save as PDF and save outside the repository. This step prepares the input without printing paper.
2. As the customer, upload the sample. Choose Review each request, **one copy**, a 15-minute expiry and preview off. Create a print code.
3. As the approved shop, enter the customer code. Choose the physical printer by name. Use one copy, all pages and printer defaults. Submit the request.
4. As the customer, verify shop, queue, copies and settings. Approve the exact request.
5. As the shop, open Print jobs and select Send to printer **once**. Watch the Windows queue. Do not click again while waiting.
6. Confirm **Sent to printer** in PrintShare. Separately check that exactly one readable sheet emerged from the correct printer. Check orientation, margins and watermark.
7. As the owner, confirm zero copies remaining, closed access and eventual Deletion complete. Check the matching job rather than a previous receipt. The original local PDF stays on your PC.

**Sent to printer means Windows accepted the submission.** Paper can still jam or run out. Never reprint automatically when the outcome is uncertain. Check the queue, device and physical output first. Use the administrator's delivery review for unresolved jobs.

## 7. Verify before relying on it

Use fresh synthetic documents and a new authorization for each exercise. Only test settings offered by the installed driver. Record the real results in this table.

| Test | Expected evidence | Actual result |
|---|---|---|
| Windows test page | A physical page emerges | NOT VERIFIED |
| Service and enrollment | Ready queue in the correct shop | NOT VERIFIED |
| Single copy | One sheet, correct content and receipt | NOT VERIFIED |
| Two copies on one allowance | Exactly two copies, zero remaining | NOT VERIFIED |
| Page selection | Only the selected pages of a multi-page PDF | NOT VERIFIED |
| Color and monochrome | Correct output on a compatible printer | NOT VERIFIED |
| Duplex | Both sides of one sheet on a compatible printer | NOT VERIFIED |
| Advance approval | Matching printer and settings work | NOT VERIFIED |
| Reboot after jobs settle | Service returns and reports readiness | NOT VERIFIED |
| Cleanup | Owner sees closure and deletion confirmation | NOT VERIFIED |

## 8. Troubleshooting and shutdown

| Problem | What to check |
|---|---|
| Queue missing from preflight | Exact spelling, driver installation, Java visibility and machine-wide registration. |
| Printer outside allowlist | Check the running backend's environment and restart after safe configuration changes. |
| Pairing rejected | Check origin, certificate trust, exact queue, shop status and fresh five-minute code. |
| Service running but printer unavailable | Check LocalService access, spooler, printer connectivity and the latest heartbeat. A status older than one minute is stale. |
| Sent but no paper | Inspect Windows queue, printer display, paper and toner. Investigate before authorizing a replacement. |
| Missing options | Use defaults first. Driver and printer capabilities determine copy, color, duplex and page-range support. |
| Demo animation does not change | The display on port 3003 follows the virtual test database only. Use the real shop status and Windows queue. |

To pause the installed worker after jobs have settled, use elevated PowerShell. Run the second command only when ready to resume.

~~~powershell
Stop-Service PrintShareAgent
Start-Service PrintShareAgent
~~~

Stopping the service temporarily does not revoke its credential. For permanent retirement, settle deliveries and revoke the device in Admin → Print shops. Keep the journal for unresolved work. Never copy the protected device credential to another workstation.

**Implementation references** — Install-Agent.ps1, Pair-Agent.ps1, agent/PrintAgent.java, agent/PrinterProfile.java, agent/PrintSettings.java and service/DeviceJobs.java. Java paths begin under i think project/src/main/java/com/secureprint.
