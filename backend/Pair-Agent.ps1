function Request-PrintShareCredential {
    param([uri]$Origin,[string]$Queue,[securestring]$Code,[switch]$VirtualTest)
    if (!$Origin.IsAbsoluteUri -or $Origin.UserInfo -or $Origin.PathAndQuery -ne '/' -or $Origin.Fragment) {
        throw 'Enter just the API origin.'
    }
    if ($Origin.Scheme -ne 'https' -and !($VirtualTest -and $Origin.Host -eq '127.0.0.1' -and $Origin.Scheme -eq 'http')) {
        throw 'Workstations require HTTPS.'
    }
    if (!$Code) { $Code=Read-Host 'One-time pairing code' -AsSecureString }
    $value=[Net.NetworkCredential]::new('', $Code).Password.Trim()
    if ($value -notmatch '^[0-9a-f]{16}$') { throw 'Invalid pairing code format.' }
    $body=@{printer=$Queue;code=$value} | ConvertTo-Json -Compress
    try {
        if ($Origin.AbsoluteUri -eq 'https://127.0.0.1:8443/' -and (Test-Path "$PSScriptRoot\.local\printer.pem")) {
            $result=$body | node.exe "$PSScriptRoot\..\tools\printer-tls.cjs" pair | ConvertFrom-Json
            if ($LASTEXITCODE) {throw 'Local pairing failed'}
        } else {
        $result=Invoke-RestMethod -Method Post -Uri ([uri]::new($Origin,'/agent/pair')) -Body ([Text.Encoding]::UTF8.GetBytes($body)) -ContentType 'application/json' -MaximumRedirection 0 -TimeoutSec 15
        }
    } catch { throw 'Pairing failed. Check the server, exact queue name and code expiration.' }
    if ($result.secret -cnotmatch '^[A-Za-z0-9_-]{43}$') { throw 'Pairing did not return a valid credential.' }
    return ConvertTo-SecureString -AsPlainText -Force -String $result.secret
}
