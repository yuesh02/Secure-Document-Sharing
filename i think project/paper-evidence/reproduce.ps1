$ErrorActionPreference = 'Stop'
New-Item -ItemType Directory -Force -Path 'paper-evidence\raw' | Out-Null
mvn clean verify *> 'paper-evidence\raw\mvn-clean-verify.txt'
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
docker compose up --build
