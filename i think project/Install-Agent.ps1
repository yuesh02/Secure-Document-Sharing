[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$Printer,
    [Parameter(Mandatory)][uri]$ApiUrl,
    [string]$Destination = (Join-Path $env:LOCALAPPDATA 'PrintShareAgent'),
    [string]$Jar = (Join-Path $PSScriptRoot 'target/secure-print-0.0.1-SNAPSHOT.jar'),
    [string]$StartupFolder = [Environment]::GetFolderPath("Startup"),
    [securestring]$DeviceSecret,
    [switch]$ValidateOnly
)
$ErrorActionPreference = 'Stop'
if ($ApiUrl.Scheme -ne 'https' -and !($ApiUrl.IsLoopback -and $ApiUrl.Scheme -eq 'http')) {
    throw 'Remote workstations require HTTPS.'
}
$java = (Get-Command java -ErrorAction Stop).Source
$printers = & $java '-Dloader.main=com.secureprint.agent.PrintAgent' -cp $Jar org.springframework.boot.loader.launch.PropertiesLauncher
if ($LASTEXITCODE -ne 0 -or $Printer -notin $printers) { throw 'The agent could not discover this printer.' }
if ($ValidateOnly) { Write-Output 'Agent jar and configured print queue verified.'; return }
$target = [IO.Directory]::CreateDirectory($Destination).FullName
[IO.Directory]::CreateDirectory((Join-Path $target 'target')) | Out-Null
Copy-Item -LiteralPath $Jar -Destination (Join-Path $target 'target/secure-print-0.0.1-SNAPSHOT.jar') -Force
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'Print-Agent.ps1') -Destination $target -Force
$env:SECURE_PRINT_API_URL = $ApiUrl.AbsoluteUri.TrimEnd('/')
$state = [IO.Directory]::CreateDirectory((Join-Path $target '.local')).FullName
$credential = if ($DeviceSecret) { $DeviceSecret } else { Read-Host 'Registered device secret' -AsSecureString }
$sha = [Security.Cryptography.SHA256]::Create()
try { $id = [BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes("$env:SECURE_PRINT_API_URL|$Printer"))).Replace('-','') } finally { $sha.Dispose() }
$credential | Export-Clixml -LiteralPath (Join-Path $state "device-$id.xml")
@{ Printer=$Printer; Api=$env:SECURE_PRINT_API_URL } | Export-Clixml -LiteralPath (Join-Path $target 'settings.xml')
$launcher = Join-Path $target 'Run.ps1'
@"
`$settings = Import-Clixml -LiteralPath (Join-Path `$PSScriptRoot 'settings.xml')
`$env:SECURE_PRINT_API_URL = `$settings.Api
& (Join-Path `$PSScriptRoot 'Print-Agent.ps1') -Printer `$settings.Printer
"@ | Set-Content -LiteralPath $launcher
$link = (New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path $StartupFolder 'PrintShare Agent.lnk'))
$link.TargetPath = (Get-Command powershell.exe).Source
$link.Arguments = '-NoProfile -WindowStyle Hidden -File "' + $launcher + '"'
$link.WorkingDirectory = $target
$link.Save()
Write-Output "Installed for this Windows user. The agent starts at sign-in."
