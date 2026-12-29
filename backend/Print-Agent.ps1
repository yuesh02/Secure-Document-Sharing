[CmdletBinding()]
param([string]$Printer,[switch]$Pair,[switch]$VirtualTest,[switch]$ReportOnly,
      [uri]$ApiUrl=$env:SECURE_PRINT_API_URL,[securestring]$PairingCode,
      [string]$Jar=(Join-Path $PSScriptRoot 'target/secure-print-0.0.1-SNAPSHOT.jar'))
$ErrorActionPreference='Stop'
. (Join-Path $PSScriptRoot 'Pair-Agent.ps1')
if (!(Test-Path -LiteralPath $Jar)) { throw 'Run mvn package first.' }
$launch=@('-Dloader.main=com.secureprint.agent.PrintAgent','-cp',$Jar,'org.springframework.boot.loader.launch.PropertiesLauncher')
if ($VirtualTest) {
    $Printer='Microsoft Print to PDF'
    if (!$ApiUrl) { $ApiUrl='http://127.0.0.1:8080' }
    if ($ApiUrl.Host -ne '127.0.0.1') {throw 'Virtual tests require a local API.'}
}
if (!$Printer) { & java @launch; return }
if (!$ApiUrl -or (!$VirtualTest -and $ApiUrl.Scheme -ne 'https') -or $ApiUrl.UserInfo -or $ApiUrl.PathAndQuery -ne '/' -or $ApiUrl.Fragment) {
    throw 'Supply the HTTPS API origin or use -VirtualTest on loopback.'
}
$folder=Join-Path $PSScriptRoot '.local'
if ($ApiUrl.AbsoluteUri -eq 'https://127.0.0.1:8443/' -and (Test-Path "$folder\printer.jks")) {
    $launch=@("-Djavax.net.ssl.trustStore=$folder\printer.jks",'-Djavax.net.ssl.trustStoreType=JKS','-Djavax.net.ssl.trustStorePassword=changeit') + $launch
}
[IO.Directory]::CreateDirectory($folder) | Out-Null
$origin=$ApiUrl.AbsoluteUri.TrimEnd('/')
$sha=[Security.Cryptography.SHA256]::Create()
try { $name=[BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes("$origin|$Printer"))).Replace('-','') }
finally { $sha.Dispose() }
$file=Join-Path $folder "device-$name.xml"
if ($Pair -or !(Test-Path -LiteralPath $file)) {
    $credential=Request-PrintShareCredential -Origin $ApiUrl -Queue $Printer -Code $PairingCode -VirtualTest:$VirtualTest
    $credential | Export-Clixml -LiteralPath $file
} else { $credential=Import-Clixml -LiteralPath $file }
$launch+=@($Printer,'--stdin')
if ($ReportOnly) { $launch+='--report-only' }
$prior=@{}
foreach($key in 'PRINTSHARE_DISPOSABLE','SECURE_PRINT_API_URL','SECURE_PRINT_PDF_OUTPUT','SECURE_PRINT_DEVICE_SECRET'){
    $prior[$key]=[Environment]::GetEnvironmentVariable($key)
}
try {
    $env:SECURE_PRINT_API_URL=$origin
    $env:SECURE_PRINT_DEVICE_SECRET=$null
    $env:PRINTSHARE_DISPOSABLE=$null
    $env:SECURE_PRINT_PDF_OUTPUT=$null
    if ($VirtualTest) {
        $env:PRINTSHARE_DISPOSABLE='1'
        $env:SECURE_PRINT_PDF_OUTPUT=Join-Path $folder 'virtual-spool'
        [IO.Directory]::CreateDirectory($env:SECURE_PRINT_PDF_OUTPUT) | Out-Null
        Write-Host 'Local virtual printer. Synthetic documents only. Test output is removed after validation.'
    }
    [Net.NetworkCredential]::new('', $credential).Password | & java @launch
    if ($LASTEXITCODE) {throw 'Agent stopped. Check the queue, server and enrollment.'}
} finally {
    $credential.Dispose()
    foreach($key in $prior.Keys){[Environment]::SetEnvironmentVariable($key,$prior[$key])}
}
