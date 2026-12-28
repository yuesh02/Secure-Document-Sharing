# Troubleshooting and safe recovery

## Where do I type a command?

Open the extracted project root in File Explorer. Type powershell in the address bar. A prompt starting with PS is PowerShell. A prompt reading mysql> expects SQL instead. Use `exit` to leave the MySQL client. Do not type the characters PS or mysql> yourself. Commands starting with a dot and a backslash refer to a file in your current folder.

## Check the basics

Use a new PowerShell window. These commands report installed tools. They do not install or remove anything.

~~~powershell
Get-Command git,java,javac,mvn,node,npm.cmd,mysql.exe,python -ErrorAction SilentlyContinue |
  Select-Object Name,Source
Get-Service -Name '*mysql*','Spooler'
Get-Printer -Name 'Microsoft Print to PDF'
Get-NetTCPConnection -State Listen |
  Where-Object LocalPort -in 3000,8080,3306,3002,18080,13307,3003 |
  Select-Object LocalPort,OwningProcess
~~~

| Symptom | What it means | What to do |
|---|---|---|
| Command not recognized | The tool is missing or PowerShell cannot locate it. | Install the named tool and reopen PowerShell. For Java install a JDK with javac. Verify Maven uses that JDK with mvn -version. |
| No pom.xml or package.json | Wrong working directory. | Use the backend folder for Maven and frontend folder for npm. Check Get-Location. |
| npm.ps1 cannot be loaded | Windows blocked the script wrapper. | Use npm.cmd as in the run guide. Do not weaken the machine-wide execution policy. |
| Access denied from MySQL | Account, password or host grant is wrong. | Check the dedicated lab login with the command below. Do not run the application as root. |
| Port in use | Another program owns the port. | Look up the owning process. Reuse it only if it is the intended instance. Never stop every Java process. |
| Browser says connection refused | Nothing is listening at that address. | Start the missing process and check its terminal for the first error. |
| Login returns 401 | Credentials or session are invalid. | Check the setup and role. Sign out and sign in again. Do not reuse another machine's encrypted XML files. |
| Action returns 403 | Permission or ownership check denied it. | Check the role and shop assignment. A shop PDF download denial is intentional. |
| 409 or repeated request conflict | A previous action or a reused retry key may conflict. | Refresh status before submitting again. Do not repeat a print to investigate a delayed response. |
| 429 | Too many attempts in a short interval. | Wait and correct the underlying input. Avoid rapid repeated sign-ins. |
| 500 or failed startup | Server encountered a problem. | Note the time, endpoint and first relevant log error. Check database connectivity, schema and storage access. Redact secrets. |
| Desktop printer display is blank on a new laptop | The optional viewer depends on the prepared isolated database. | Use the shop Print jobs page and owner receipt for setup B. The example screenshots explain the original projector view. |
| Only an older Java change appears | An old packaged JAR may be running. | Stop the development server and agent safely, rebuild and start the same build for both. |

For setup B only, verify the MySQL account without displaying the password in the command line.

~~~powershell
mysql.exe --host=127.0.0.1 --user=printshare_lab -p printshare_lab
~~~

At the mysql> prompt after first startup, try these read-only checks.

~~~sql
SELECT DATABASE();
SHOW TABLES;
SELECT version, success FROM sp_flyway_history ORDER BY installed_rank;
SELECT state, COUNT(*) FROM sp_device_jobs GROUP BY state;
exit
~~~

## How do I know I finished?

| Check | Evidence to look for |
|---|---|
| Web page | Login form appears. |
| Backend | /ready returns HTTP 204. An empty response body is expected. |
| Accounts | Each role reaches a different dashboard. |
| Printer | Shop sees its registered queue and can select it. |
| Permissions | A manual request waits for the correct owner. An unauthorized shop cannot fetch the PDF. |
| Delivery | Job moves from queued to Sent to printer. Confirm the matching job, not an earlier row. |
| Copy limit | A spent code cannot release another copy. |
| Cleanup | The latest matching receipt says Deletion complete after access ends. |

When reporting an issue, record the setup letter, Windows version, branch or archive date, user role, last successful check and first error. A screenshot should hide customer names, codes and credentials.
