param([string]$Printer, [switch]$Pair)
$jar = Join-Path $PSScriptRoot 'target/secure-print-0.0.1-SNAPSHOT.jar'
if (!(Test-Path $jar)) { throw 'Run mvn verify first.' }
$argsList = @('-Dloader.main=com.secureprint.agent.PrintAgent','-cp',$jar,'org.springframework.boot.loader.launch.PropertiesLauncher')
if ($Printer) {
    if (!$env:SECURE_PRINT_DEVICE_SECRET) {
        $identity = "$env:SECURE_PRINT_API_URL|$Printer"
        $sha = [Security.Cryptography.SHA256]::Create()
        try { $name = [BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($identity))).Replace('-','') } finally { $sha.Dispose() }
        $folder = Join-Path $PSScriptRoot '.local'
        [IO.Directory]::CreateDirectory($folder) | Out-Null
        $file = Join-Path $folder ("device-$name.xml")
        if ($Pair -or !(Test-Path -LiteralPath $file)) {
            $credential = Read-Host 'Registered device secret' -AsSecureString
            $credential | Export-Clixml -LiteralPath $file
        } else { $credential = Import-Clixml -LiteralPath $file }
        $env:SECURE_PRINT_DEVICE_SECRET = [Net.NetworkCredential]::new('', $credential).Password
    }
    $argsList += $Printer
}
try { & java @argsList } finally { Remove-Item Env:SECURE_PRINT_DEVICE_SECRET -ErrorAction SilentlyContinue }
