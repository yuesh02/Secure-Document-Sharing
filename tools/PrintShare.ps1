param([ValidateSet('Start','Stop','Login','Pair','Share','Api','Web','Agent','PrinterTls')]$Action='Start',[switch]$NoBrowser)
$ErrorActionPreference='Stop'
$root=Split-Path $PSScriptRoot
Set-Location -LiteralPath $root
if ($Action -eq 'Share') { & "$PSScriptRoot\Export-Source.ps1"; return }
if (!(Test-Path .env)) { [IO.File]::Copy("$root\.env.example","$root\.env") }
$config=@{}
foreach ($line in Get-Content .env) {
    if ($line -match '^\s*(#|$)') {continue}
    if ($line -notmatch '^([A-Z_]+)=(.*)$') {throw 'Expected KEY=value in .env'}
    $config[$Matches[1]]=$Matches[2].Trim()
}
$state="$root\backend\.local"
$run="$state\launcher"
[IO.Directory]::CreateDirectory($run) | Out-Null
$jar='secure-print-0.0.1-SNAPSHOT.jar'
if ($config.MODE) {throw 'Old settings detected. Preserve local data and migrate before using the standard .env.'}
foreach ($key in 'DB_PORT','API_PORT','WEB_PORT') {
    if ([int]$config[$key] -lt 1 -or [int]$config[$key] -gt 65535) {throw "Invalid $key"}
}
$dbPort=[int]$config.DB_PORT; $apiPort=[int]$config.API_PORT; $webPort=[int]$config.WEB_PORT
$db=$config.DB_NAME; $user=$config.DB_USERNAME
if ($db -cnotmatch '^[a-z][a-z0-9]{1,30}$' -or $user -cnotmatch '^[a-z][a-z0-9_]{1,30}$' -or $user -eq 'root') {throw 'Check database name and application user in .env'}
$dbFile="$run\db-$dbPort-$db-$user.xml"
$api="http://127.0.0.1:$apiPort"
$portal="http://127.0.0.1:$webPort"
if ($Action -eq 'Login') {
    if ((Test-Path "$state\user.xml") -and (Test-Path "$state\shop.xml")) {
        $role=Read-Host 'Choose user, shop or admin'
        if ($role -notin 'user','shop','admin') {throw 'Unknown role'}
        $email=if ($role -eq 'admin') {'admin@secureprint.local'} else {"$role@example.test"}
        Write-Host $email
        $file=if ($role -eq 'admin') {'local-admin'} else {$role}
        Set-Clipboard -Value ([Net.NetworkCredential]::new('',(Import-Clixml "$state\$file.xml")).Password)
    } else { & .\backend\Copy-LocalAdminPassword.ps1 }
    Read-Host 'Paste the password in the browser with Ctrl+V. Then return here and press Enter to clear the clipboard' | Out-Null
    Add-Type -AssemblyName System.Windows.Forms
    [System.Windows.Forms.Clipboard]::Clear()
    return
}
function Start-Component($kind,$script=$PSCommandPath,$mode=$kind) {
    Write-Host "Starting $kind..."
    $params=@{
        FilePath='powershell.exe'
        ArgumentList="-NoProfile -NonInteractive -File ""$script"" $mode"
        WindowStyle='Hidden'
        RedirectStandardOutput="$run\$kind.log"
        RedirectStandardError="$run\$kind.err.log"
    }
    $process=Start-Process @params -PassThru
    "$($process.Id) $($process.StartTime.Ticks)" | Set-Content "$run\$kind.pid"
    return $process
}
function Get-OwnedProcess($kind) {
    if (Test-Path "$run\$kind.pid") {
        $number,$ticks=(Get-Content "$run\$kind.pid") -split ' '
        $p=Get-Process -Id $number -ErrorAction SilentlyContinue
        if ($p -and $p.StartTime.Ticks -eq [long]$ticks) {return $p}
    }
}
if ($Action -eq 'Stop') {
    if ((Read-Host 'Finish all print jobs first. Type STOP to close launcher services') -ne 'STOP') {return}
    foreach ($kind in 'Agent','Display','PrinterTls','Web','Api') {
        $p=Get-OwnedProcess $kind
        if ($p) {
            Write-Host "Stopping $kind..."
            taskkill.exe /PID $p.Id /T /F
            if ($LASTEXITCODE) {throw "Could not stop $kind"}
        }
    }
    $ports=@($webPort,$apiPort)
    $open=[Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners() |
        Where-Object {$_.Port -in $ports}
    if ($open) {throw "Still listening on port(s) $($open.Port). Check manually started services."}
    Write-Host 'PrintShare stopped. Windows MySQL was left running.'
    Start-Sleep 3
    return
}
function Test-Port($port) {
    $tcp=[Net.Sockets.TcpClient]::new()
    try { $tcp.Connect('127.0.0.1',$port); return $true } catch {return $false} finally {$tcp.Dispose()}
}
function Wait-Ready($port,$path,$process) {
    for ($i=0;$i -lt 100;$i++) {
        if ($process -and $process.HasExited) {break}
        try {
            if (!$path) {if (Test-Port $port) {return}}
            else {
                $response=Invoke-WebRequest "http://127.0.0.1:$port/$path" -UseBasicParsing -TimeoutSec 2 -MaximumRedirection 0
                if (($path -eq 'ready' -and $response.StatusCode -eq 204) -or ($path -eq 'login' -and $response.Content -match 'id="root"')) {return}
            }
        } catch {}
        Start-Sleep 1
    }
    throw "Service on $port did not become ready. Check $run for logs."
}
function Initialize-Database {
    if (Test-Path $dbFile) {
        foreach ($file in 'master-key','jwt-secret','local-admin') {
            if (!(Test-Path "$state\$file.xml") -and (Test-Path "$run\initialized")) {
                throw 'Protected configuration is incomplete. Restore the original files before restarting.'
            }
        }
        return
    }
    if (Test-Path "$state\master-key.xml") {throw 'Existing protected data found. Restore the matching database credential before starting.'}
    Write-Host "First run creates a new database $db and account $user on local MySQL port $dbPort."
    $password=Read-Host 'MySQL root password (used once)' -AsSecureString
    $prior=$env:MYSQL_PWD
    try {
        $env:MYSQL_PWD=[Net.NetworkCredential]::new('',$password).Password
        $sql="CREATE DATABASE $db CHARACTER SET utf8mb4; CREATE USER '$user'@'127.0.0.1' IDENTIFIED BY RANDOM PASSWORD; GRANT ALL PRIVILEGES ON $db.* TO '$user'@'127.0.0.1';"
        $mysqlArgs=@('--no-defaults','--protocol=TCP','--host=127.0.0.1',"--port=$dbPort",'--user=root','--batch','--raw','--skip-column-names')
        $check=& mysql.exe @mysqlArgs -e "SELECT (SELECT COUNT(*) FROM information_schema.schemata WHERE schema_name='$db')+(SELECT COUNT(*) FROM mysql.user WHERE user='$user')"
        if ($LASTEXITCODE -or $check -ne '0') {throw 'Login failed or database/account name taken. No changes made.'}
        $result=& mysql.exe @mysqlArgs -e $sql
        $status=$LASTEXITCODE
        if ($result) {
            $value=($result -split "\t")[2]
            ConvertTo-SecureString $value -AsPlainText -Force | Export-Clixml $dbFile -NoClobber
        }
        if ($status -or !(Test-Path $dbFile)) {throw 'Database setup incomplete. Check MySQL permissions and existing database/account names before retrying.'}
    } finally { $env:MYSQL_PWD=$prior; $password.Dispose() }
}
if ($Action -eq 'Api') {
    foreach ($key in 'ADMIN_EMAIL','ADMIN_PASSWORD','APP_MASTER_KEY','JWT_SECRET','STORAGE_DIRECTORY') {[Environment]::SetEnvironmentVariable($key,$null)}
    $env:DB_USERNAME=$user
    $env:DB_PASSWORD=[Net.NetworkCredential]::new('',(Import-Clixml $dbFile)).Password
    $env:DB_URL="jdbc:mysql://127.0.0.1:$dbPort/$db"
    $env:SERVER_PORT=$apiPort
    $env:SPRING_PROFILES_ACTIVE='local'
    $env:CORS_ALLOWED_ORIGIN=$portal
    $env:SECUREPRINT_PORTAL_URL=$portal
    & .\backend\Start-Local.ps1 -VerifiedJar "target\$jar"
    return
}
if ($Action -eq 'Web') {
    Set-Location frontend
    $env:VITE_API_BASE_URL=$api
    node.exe node_modules/vite/bin/vite.js --host 127.0.0.1 --port $webPort --strictPort
    return
}
if ($Action -eq 'PrinterTls') {
    [Net.NetworkCredential]::new('',(Import-Clixml "$state\printer-pass.xml")).Password | node.exe "$PSScriptRoot\printer-tls.cjs" $apiPort
    exit $LASTEXITCODE
}
$queue='Microsoft Print to PDF'
$options=@{VirtualTest=$true;ApiUrl=$api}
if ($config.PRINTER_MODE -eq 'physical') {
    $queue=$config.PRINTER_NAME
    if (!$queue -or $config.PRINTER_API_URL -notmatch '^https://[^/?#@]+/?$') {throw 'Set PRINTER_NAME and a trusted HTTPS PRINTER_API_URL in .env'}
    $options=@{Printer=$queue;ApiUrl=$config.PRINTER_API_URL}
    if ($config.PRINTER_API_URL -eq 'https://127.0.0.1:8443' -and (Test-Path "$state\printer.p12") -and $Action -in 'Start','Pair') {
        if (!(Test-Port 8443)) {
            $tls=Start-Component PrinterTls
            Wait-Ready 8443 '' $tls
        }
    }
} elseif ($config.PRINTER_MODE -notin 'off','virtual') {throw 'Check PRINTER_MODE'}
if ($Action -in 'Agent','Pair') {
    if ($config.PRINTER_MODE -eq 'off') {throw 'Printer disabled in .env'}
    $env:SECURE_PRINT_JOURNAL="$state\journal"
    $pair=$Action -eq 'Pair'
    & .\backend\Print-Agent.ps1 @options -Pair:$pair -ReportOnly:$pair
    if ($pair) {Write-Host 'Run Start PrintShare again to connect the printer.'; Start-Sleep 4}
    return
}
function Test-Existing($port,$pattern) {
    if (!(Test-Port $port)) {return $false}
    $listener=Get-NetTCPConnection -LocalPort $port -State Listen | Select-Object -First 1
    $owner=Get-CimInstance Win32_Process -Filter "ProcessId=$($listener.OwningProcess)"
    if ("$($owner.Name) $($owner.CommandLine)" -notmatch $pattern) {throw "Unexpected program on port $port. Close it before starting."}
    Write-Host "Already running on $port"
    return $true
}
if (!(Test-Existing $dbPort '^mysqld\.exe ')) {
    $services=@(Get-Service 'MySQL*' | Where-Object Name -Match '^MySQL\d*$')
    if ($services.Count -ne 1 -or $services[0].Status -ne 'Stopped') {throw "Start MySQL on port $dbPort in Windows Services."}
    Start-Service -InputObject $services[0]
    $proc=$null
    Wait-Ready $dbPort '' $proc
}
$proc=$null
if (!(Test-Existing $apiPort ([regex]::Escape($jar)))) {
    Initialize-Database
    $target=Get-Item "backend\target\$jar" -ErrorAction SilentlyContinue
    if (!$target -or (Get-ChildItem backend\src\main,backend\pom.xml -File -Recurse | Where-Object LastWriteTime -gt $target.LastWriteTime)) {
        Push-Location backend
        try { mvn.cmd -B package; if ($LASTEXITCODE) {throw 'Backend build failed'} } finally {Pop-Location}
    }
    $proc=Start-Component Api
}
Wait-Ready $apiPort ready $proc
if ($proc) {Set-Content "$run\initialized" $db}
$proc=$null
if (!(Test-Existing $webPort 'vite\.js')) {
    if (!(Test-Path frontend\node_modules\vite\bin\vite.js)) {
        Push-Location frontend
        try { npm.cmd ci; if ($LASTEXITCODE) {throw 'Frontend installation failed'} } finally {Pop-Location}
    }
    $proc=Start-Component Web
}
Wait-Ready $webPort login $proc
if ($config.PRINTER_MODE -ne 'off') {
    $origin=([uri]$options.ApiUrl).AbsoluteUri.TrimEnd('/')
    $sha=[Security.Cryptography.SHA256]::Create()
    try {$id=[BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes("$origin|$queue"))).Replace('-','')} finally {$sha.Dispose()}
    $agents=Get-CimInstance Win32_Process -Filter "Name='java.exe'" | Where-Object {$_.CommandLine -match 'PrintAgent' -and $_.CommandLine.Contains($queue)}
    if ($agents) {Write-Host 'Agent already running for this Windows queue. Check Workstations for online status.'}
    elseif (!(Test-Path "$state\device-$id.xml")) {Write-Host 'Register the printer, run Pair Printer, then Start PrintShare again.'}
    else { $agent=Start-Component Agent; Start-Sleep 2; if ($agent.HasExited) {throw "Check $run\Agent.err.log"} }
}
if ($config.PRINTER_MODE -eq 'virtual' -and (Test-Path "$state\device-$id.xml") -and
    !(Test-Port 3003) -and (Get-Command python -ErrorAction SilentlyContinue)) {
    $null=Start-Component Display "$PSScriptRoot\Show-Printer.ps1" "$dbPort $db $user $id"
}
Write-Host "Ready: $portal/login"
if (!$NoBrowser) {Start-Process "$portal/login"}
