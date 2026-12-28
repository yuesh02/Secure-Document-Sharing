# Local walkthrough only. Never point this at a live customer database.
$ErrorActionPreference = 'Stop'
$file = Join-Path $PSScriptRoot '..\i think project\.local\tour\db.xml'
$secret = Import-Clixml -LiteralPath $file
$old = $env:MYSQL_PWD
try {
    $env:MYSQL_PWD = [Net.NetworkCredential]::new('', $secret).Password
    python -u (Join-Path $PSScriptRoot 'printer_display.py')
} finally {
    $env:MYSQL_PWD = $old
    $secret.Dispose()
}
