$ErrorActionPreference = 'Stop'
$botDir = $PSScriptRoot
$envFile = Join-Path $botDir '.env'

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    throw 'Node.js is unavailable. Install Node.js LTS, reopen PowerShell, and retry.'
}
if (-not (Test-Path -LiteralPath $envFile)) {
    throw "Telegram token configuration is missing. Create '$envFile' with one line: BOT_TOKEN=your-new-token"
}

Push-Location $botDir
try {
    & node --env-file=.env telegram.js
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
} finally {
    Pop-Location
}
