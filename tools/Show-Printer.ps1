param([int]$Port,[string]$Database,[string]$Username,[string]$Device)
$ErrorActionPreference='Stop'
if ($Device -notmatch '^[A-F0-9]{64}$') {throw 'Use Start PrintShare.cmd'}
$state=Join-Path $PSScriptRoot '..\backend\.local'
$env:MYSQL_PWD=[Net.NetworkCredential]::new('',(Import-Clixml "$state\launcher\db-$Port-$Database-$Username.xml")).Password
$credential=Import-Clixml "$state\device-$Device.xml"
try {
    $sha=[Security.Cryptography.SHA256]::Create()
    $bytes=[Text.Encoding]::ASCII.GetBytes([Net.NetworkCredential]::new('', $credential).Password)
    $digest=[BitConverter]::ToString($sha.ComputeHash($bytes)).Replace('-','')
    $env:PRINTSHARE_DISPLAY_ID="SELECT id FROM sp_print_devices WHERE secret_hash=UNHEX('$digest') AND revoked=0" |
        mysql.exe --no-defaults --host=127.0.0.1 "--port=$Port" "--user=$Username" "--database=$Database" --batch --skip-column-names
    if ($LASTEXITCODE -or $env:PRINTSHARE_DISPLAY_ID -notmatch '^[a-f0-9-]{36}$') {throw 'No matching paired device'}
    python -u (Join-Path $PSScriptRoot 'printer_display.py') $Port $Database $Username
} finally {
    $env:MYSQL_PWD=$null
    $credential.Dispose()
    $sha.Dispose()
}
