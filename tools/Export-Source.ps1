$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
Add-Type -AssemblyName System.IO.Compression
$root=Split-Path $PSScriptRoot
Set-Location -LiteralPath $root
$files=Get-Item '.env.example','.gitignore','README.md','Start PrintShare.cmd','Stop PrintShare.cmd','shortcuts/Login Details.cmd','shortcuts/Pair Printer.cmd','shortcuts/Share PrintShare.cmd',
    'tools/PrintShare.ps1','tools/Export-Source.ps1',
    'tools/Show-Printer.ps1','tools/printer_display.py','tools/printer_display.html',
    'backend/pom.xml','backend/Start-Local.ps1','backend/Pair-Agent.ps1','backend/Print-Agent.ps1','backend/Install-Agent.ps1','backend/Copy-LocalAdminPassword.ps1',
    'frontend/package.json','frontend/package-lock.json','frontend/index.html','frontend/eslint.config.js','frontend/vite.config.js' -Force
$files+=Get-ChildItem backend/src,backend/tests,backend/converter,backend/ops,backend/agent-service,frontend/src,frontend/public,frontend/tests -Recurse -File |
    Where-Object { $_.Extension -in '.java','.sql','.factories','.js','.jsx','.svg','.png','.css','.cjs','.py','.sh','.cs' -or $_.Name -in 'application.yml','application-demo.yml','application-dev.yml' }
[IO.Directory]::CreateDirectory("$root\exports") | Out-Null
$zip="$root\exports\PrintShare-$(Get-Date -Format yyyyMMdd-HHmmss-fff).zip"
$archive=[IO.Compression.ZipFile]::Open($zip,'Create')
try {
    foreach ($file in $files) {
        $path=$file.FullName.Substring($root.Length+1).Replace('\','/')
        if ($path -match '(^|/)(\.local|node_modules|target|dist|storage|\.env)(/|$)' -or ($file.Attributes -band [IO.FileAttributes]::ReparsePoint)) {throw "Excluded path: $path"}
        [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive,$file.FullName,$path) | Out-Null
    }
} finally {$archive.Dispose()}
Write-Host "Created $zip ($($files.Count) files). Share only this ZIP."
Start-Sleep 3
