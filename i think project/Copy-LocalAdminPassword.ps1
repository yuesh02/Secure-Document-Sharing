$path = Join-Path $PSScriptRoot '.local/local-admin.xml'
if (!(Test-Path -LiteralPath $path)) { throw 'Start the local backend first, or use the administrator credentials you configured.' }
$secret = Import-Clixml -LiteralPath $path
Write-Host 'Local administrator: admin@secureprint.local'
Set-Clipboard -Value ([Net.NetworkCredential]::new('', $secret).Password)
Write-Host 'Password copied to your clipboard. Paste it into the local sign-in form.'
