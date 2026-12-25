[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$Printer,
    [Parameter(Mandatory)][uri]$ApiUrl,
    [string]$Jar = (Join-Path $PSScriptRoot 'target/secure-print-0.0.1-SNAPSHOT.jar'),
    [securestring]$PairingCode,
    [switch]$ValidateOnly
)
$ErrorActionPreference='Stop'
. (Join-Path $PSScriptRoot 'Pair-Agent.ps1')
if (!$ApiUrl.IsAbsoluteUri -or $ApiUrl.Scheme -ne 'https' -or $ApiUrl.UserInfo -or $ApiUrl.PathAndQuery -ne '/' -or $ApiUrl.Fragment) {
    throw 'Supply a trusted HTTPS API origin.'
}
$java=(Get-Command java.exe -CommandType Application | Select-Object -First 1).Source
$queues=& $java '-Dloader.main=com.secureprint.agent.PrintAgent' -cp $Jar org.springframework.boot.loader.launch.PropertiesLauncher
if ($LASTEXITCODE -or $Printer -cnotin $queues) {throw 'The exact queue name must be visible to Java.'}
$compiler=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$source=Join-Path $PSScriptRoot 'agent-service\PrintShareService.cs'
if ($ValidateOnly) {
    $target=New-Item -ItemType Directory -Path (Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString()))
    $target=$target.FullName
} else {
    if ($Printer -match 'print to pdf|xps document|onenote|fax') { throw 'Use Print-Agent.ps1 -VirtualTest for a local virtual queue.' }
    if (![Security.Principal.WindowsPrincipal]::new([Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {throw 'Run from an elevated PowerShell terminal.'}
    if (Get-Service PrintShareAgent -ErrorAction SilentlyContinue) { throw 'An agent service already exists. Stop and remove the previous installation first.' }
    $target=Join-Path $env:ProgramFiles 'PrintShareAgent'
    New-Item -ItemType Directory -Path $target | Out-Null
    & icacls.exe $target /inheritance:r /grant:r '*S-1-5-18:(OI)(CI)F' '*S-1-5-32-544:(OI)(CI)F' | Out-Null
    if ($LASTEXITCODE) {throw 'Could not protect the installation folder.'}
}
$exe=Join-Path $target 'PrintShareService.exe'
& $compiler /nologo /target:exe "/out:$exe" /reference:System.ServiceProcess.dll /reference:System.Security.dll $source
if ($LASTEXITCODE) {throw 'Service compilation failed.'}
if ($ValidateOnly) {
    try {
        & $exe --validate
        if ($LASTEXITCODE) {throw 'Service preflight failed.'}
        Write-Output 'Agent jar, queue and service executable verified. No service installed.'
    } finally {
        Remove-Item -LiteralPath $exe -Force
        [IO.Directory]::Delete($target,$false)
    }
    return
}
Copy-Item -LiteralPath $Jar -Destination (Join-Path $target 'agent.jar')
$state=New-Item -ItemType Directory -Path (Join-Path $target 'state')
[IO.File]::WriteAllText((Join-Path $target 'java.txt'),$java)
[IO.File]::WriteAllText((Join-Path $target 'printer.txt'),$Printer)
[IO.File]::WriteAllText((Join-Path $target 'origin.txt'),$ApiUrl.AbsoluteUri)
function Invoke-PrintShareSC {
    & sc.exe @args
    if($LASTEXITCODE){throw 'Windows Service Control Manager rejected the configuration.'}
}
$binaryPath=if($PSVersionTable.PSVersion.Major -le 5){'\"'+$exe+'\"'}else{'"'+$exe+'"'}
Invoke-PrintShareSC create PrintShareAgent binPath= $binaryPath start= demand obj= 'NT AUTHORITY\LocalService' depend= Spooler
Invoke-PrintShareSC sidtype PrintShareAgent unrestricted
& icacls.exe $target /grant 'NT SERVICE\PrintShareAgent:(OI)(CI)RX' | Out-Null
if ($LASTEXITCODE) {throw 'Could not grant service read access.'}
& icacls.exe $state.FullName /grant 'NT SERVICE\PrintShareAgent:(OI)(CI)M' | Out-Null
if ($LASTEXITCODE) {throw 'Could not grant service journal access.'}
Add-Type -AssemblyName System.Security
$credential=Request-PrintShareCredential $ApiUrl $Printer $PairingCode
$bytes=[Text.Encoding]::ASCII.GetBytes([Net.NetworkCredential]::new('', $credential).Password)
try {
    $protected=[Security.Cryptography.ProtectedData]::Protect($bytes,$null,[Security.Cryptography.DataProtectionScope]::LocalMachine)
    [IO.File]::WriteAllBytes((Join-Path $target 'device.bin'),$protected)
} finally { [Array]::Clear($bytes,0,$bytes.Length); $credential.Dispose() }
Invoke-PrintShareSC config PrintShareAgent start= delayed-auto
Invoke-PrintShareSC failure PrintShareAgent reset= 86400 actions= restart/15000/restart/30000/restart/60000
Start-Service PrintShareAgent
Get-Service PrintShareAgent
