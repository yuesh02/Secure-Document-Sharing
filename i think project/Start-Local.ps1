param([string]$VerifiedJar)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
if (!$env:DB_USERNAME) { $env:DB_USERNAME = $env:DB_USER }
if (!$env:DB_USERNAME -or !$env:DB_PASSWORD) { throw 'Set DB_USERNAME and DB_PASSWORD for your local MySQL account.' }
$state = Join-Path $PSScriptRoot '.local'
[IO.Directory]::CreateDirectory($state) | Out-Null
function Read-LocalSecret([string]$name) {
    $path = Join-Path $state ($name + '.xml')
    if (!(Test-Path -LiteralPath $path)) {
        $bytes = New-Object byte[] 32
        $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
        try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
        $secret = ConvertTo-SecureString ([Convert]::ToBase64String($bytes)) -AsPlainText -Force
        $secret | Export-Clixml -LiteralPath $path -NoClobber
    }
    $saved = Import-Clixml -LiteralPath $path
    return [Net.NetworkCredential]::new('', $saved).Password
}
if (!$env:DB_URL) { $env:DB_URL = 'jdbc:mysql://127.0.0.1:3306/secure_print' }
if (!$env:APP_MASTER_KEY) { $env:APP_MASTER_KEY = Read-LocalSecret 'master-key' }
if (!$env:JWT_SECRET) { $env:JWT_SECRET = Read-LocalSecret 'jwt-secret' }
if (!$env:STORAGE_DIRECTORY) { $env:STORAGE_DIRECTORY = Join-Path $state 'storage' }
if (!$env:ADMIN_EMAIL -and !$env:ADMIN_PASSWORD) {
    $env:ADMIN_EMAIL = 'admin@secureprint.local'
    $env:ADMIN_PASSWORD = Read-LocalSecret 'local-admin'
}
if (!$env:SECUREPRINT_CONVERTER) { $env:SECUREPRINT_CONVERTER = 'wsl' }
# Local spooler acceptance test queue. Hosted installations supply a physical queue list.
if (!$env:SECUREPRINT_APPROVED_PRINTERS) { $env:SECUREPRINT_APPROVED_PRINTERS = 'Microsoft Print to PDF' }
$env:APP_REFRESH_COOKIE_SECURE = 'false'
$env:SERVER_ADDRESS = '127.0.0.1'
if (!$env:SPRING_PROFILES_ACTIVE) { $env:SPRING_PROFILES_ACTIVE = 'local' }
$env:SPRING_FLYWAY_TABLE = 'sp_flyway_history'
$env:SPRING_FLYWAY_LOCATIONS = 'classpath:db/shared-local'
$env:SPRING_FLYWAY_BASELINE_ON_MIGRATE = 'true'
$env:SPRING_FLYWAY_BASELINE_VERSION = '0'
if (!$VerifiedJar) {
    mvn -B package
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    $VerifiedJar = Join-Path $PSScriptRoot 'target/secure-print-0.0.1-SNAPSHOT.jar'
}
& java -jar (Resolve-Path -LiteralPath $VerifiedJar).Path
exit $LASTEXITCODE




