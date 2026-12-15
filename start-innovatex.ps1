$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$slangDir = Join-Path $root 'bot-and-ai\Slang-AI'
$telegramDir = Join-Path $root 'bot-and-ai\telegram-bot'
$whatsappDir = Join-Path $root 'bot-and-ai\whatsapp-bot'
$runDir = Join-Path $root '.run'

$node = Get-Command node -ErrorAction SilentlyContinue
$npm = Get-Command npm -ErrorAction SilentlyContinue
$pythonLauncher = Get-Command py -ErrorAction SilentlyContinue
if (-not $pythonLauncher) { $pythonLauncher = Get-Command python -ErrorAction SilentlyContinue }
if (-not $node -or -not $npm) { throw 'Install Node.js 20 LTS or newer, then reopen PowerShell.' }
if (-not $pythonLauncher) { throw 'Install Python 3.10 or newer, then reopen PowerShell.' }

$nodeVersion = (& $node.Source --version).TrimStart('v').Split('.')[0]
if ([int]$nodeVersion -lt 20) { throw 'Node.js 20 or newer is required for the Telegram bot.' }

$geminiEnv = Join-Path $slangDir '.env'
$telegramEnv = Join-Path $telegramDir '.env'
if (-not (Test-Path $geminiEnv)) { throw 'Create bot-and-ai\Slang-AI\.env from .env.example and add GEMINI_API_KEY.' }
if (-not (Select-String -Path $geminiEnv -Pattern '^\s*GEMINI_API_KEY\s*=\s*[^\s#]+' -Quiet)) { throw 'GEMINI_API_KEY is missing in bot-and-ai\Slang-AI\.env.' }
if (-not (Test-Path $telegramEnv)) { throw 'Create bot-and-ai\telegram-bot\.env from .env.example and add BOT_TOKEN.' }
if (-not (Select-String -Path $telegramEnv -Pattern '^\s*BOT_TOKEN\s*=\s*[^\s#]+' -Quiet)) { throw 'BOT_TOKEN is missing in bot-and-ai\telegram-bot\.env.' }
$whatsappEnv = Join-Path $whatsappDir '.env'
if (-not (Test-Path $whatsappEnv)) { Copy-Item (Join-Path $whatsappDir '.env.example') $whatsappEnv }
function Get-DotEnvValue([string]$file, [string]$key) {
    $line = Select-String -Path $file -Pattern "^\s*$([regex]::Escape($key))\s*=" | Select-Object -First 1
    if (-not $line) { return '' }
    return (($line.Line -split '=',2)[1]).Trim().Trim('"').Trim("'")
}
$chromePath = Get-DotEnvValue $whatsappEnv 'CHROME_PATH'
if (-not $chromePath) {
    foreach ($candidate in @(
        (Join-Path $env:ProgramFiles 'Google\Chrome\Application\chrome.exe'),
        (Join-Path ${env:ProgramFiles(x86)} 'Google\Chrome\Application\chrome.exe')
    )) {
        if (Test-Path -LiteralPath $candidate) { $chromePath = $candidate; break }
    }
    if ($chromePath) {
        $lines = @(Get-Content -LiteralPath $whatsappEnv)
        if ($lines | Where-Object { $_ -match '^\s*CHROME_PATH\s*=' }) {
            $lines = $lines | ForEach-Object { if ($_ -match '^\s*CHROME_PATH\s*=') { "CHROME_PATH=$chromePath" } else { $_ } }
        } else { $lines += "CHROME_PATH=$chromePath" }
        Set-Content -LiteralPath $whatsappEnv -Value $lines -Encoding utf8
    }
}
$bridgeSecret = Get-DotEnvValue $geminiEnv 'BRIDGE_SHARED_SECRET'
if ($bridgeSecret.Length -lt 32 -or $bridgeSecret -like 'replace_with_*') { throw 'Set a random BRIDGE_SHARED_SECRET (at least 32 characters) in all three local .env files. Do not share it publicly.' }
foreach ($file in @($telegramEnv,$whatsappEnv)) {
    if ((Get-DotEnvValue $file 'BRIDGE_SHARED_SECRET') -cne $bridgeSecret) { throw 'BRIDGE_SHARED_SECRET must match in Slang-AI, Telegram, and WhatsApp .env files.' }
}

New-Item -ItemType Directory -Path $runDir -Force | Out-Null
function Get-ManagedProcess([string]$name) {
    $pidFile = Join-Path $runDir "$name.pid"
    if (-not (Test-Path $pidFile)) { return $null }
    $parts = (Get-Content -Raw $pidFile).Trim().Split('|')
    if ($parts.Count -ne 2) { Remove-Item $pidFile -Force; return $null }
    try { $proc = Get-Process -Id ([int]$parts[0]) -ErrorAction Stop } catch { Remove-Item $pidFile -Force; return $null }
    if ($proc.StartTime.ToUniversalTime().Ticks.ToString() -ne $parts[1]) { Remove-Item $pidFile -Force; return $null }
    return $proc
}
function Save-ManagedProcess([string]$name, $proc) {
    $pidFile = Join-Path $runDir "$name.pid"
    Set-Content -Path $pidFile -Value "$($proc.Id)|$($proc.StartTime.ToUniversalTime().Ticks)"
}

foreach ($botDir in @($telegramDir, $whatsappDir)) {
    if (-not (Test-Path (Join-Path $botDir 'node_modules'))) {
        Push-Location $botDir
        try { & $npm.Source ci; if ($LASTEXITCODE -ne 0) { throw "npm ci failed in $botDir" } }
        finally { Pop-Location }
    }
}

$venvPython = $null
foreach ($candidate in @(
    (Join-Path $slangDir '.venv\Scripts\python.exe'),
    (Join-Path $slangDir '.venv313\Scripts\python.exe')
)) {
    if (-not (Test-Path -LiteralPath $candidate)) { continue }
    & $candidate -c 'from dotenv import load_dotenv; from google import genai' *> $null
    if ($LASTEXITCODE -eq 0) { $venvPython = $candidate; break }
}
if (-not $venvPython) {
    $venvPython = Join-Path $slangDir '.venv\Scripts\python.exe'
    Push-Location $slangDir
    try {
        if ($pythonLauncher.Name -eq 'py.exe') { & $pythonLauncher.Source -3 -m venv .venv }
        else { & $pythonLauncher.Source -m venv .venv }
        if ($LASTEXITCODE -ne 0) { throw 'Could not create Slang-AI Python environment.' }
    } finally { Pop-Location }
}
& $venvPython -m pip install -r (Join-Path $slangDir 'requirements.txt')
if ($LASTEXITCODE -ne 0) { throw 'Slang-AI dependency installation failed.' }

$health = 'http://127.0.0.1:8001/health'
$bridgeRunning = $false
try { $bridgeRunning = [bool](Invoke-RestMethod -Uri $health -TimeoutSec 2).translatorReady } catch {}
if (-not $bridgeRunning) {
    $bridge = Start-Process -FilePath $venvPython -ArgumentList 'slang_ai_api.py' -WorkingDirectory $slangDir -WindowStyle Hidden -PassThru
    Save-ManagedProcess 'slang' $bridge
    $ready = $false
    for ($i = 0; $i -lt 30; $i++) {
        Start-Sleep -Milliseconds 500
        try { if ((Invoke-RestMethod -Uri $health -TimeoutSec 2).translatorReady) { $ready = $true; break } } catch {}
    }
    if (-not $ready) { throw 'Slang-AI did not start. Check its Python dependencies and Gemini API key.' }
}

$siteRunning = $false
try { $siteRunning = (Invoke-WebRequest -Uri 'http://127.0.0.1:8000/index.html' -TimeoutSec 2).StatusCode -eq 200 } catch {}
if (-not $siteRunning) {
    $site = Start-Process -FilePath $venvPython -ArgumentList @('-m','http.server','8000','--bind','127.0.0.1') -WorkingDirectory $root -WindowStyle Hidden -PassThru
    Save-ManagedProcess 'website' $site
    Start-Sleep -Seconds 1
}

if (-not (Get-ManagedProcess 'telegram')) {
    $telegram = Start-Process -FilePath $node.Source -ArgumentList @('--env-file=.env','telegram.js') -WorkingDirectory $telegramDir -WindowStyle Hidden -RedirectStandardOutput (Join-Path $runDir 'telegram.out.log') -RedirectStandardError (Join-Path $runDir 'telegram.err.log') -PassThru
    Save-ManagedProcess 'telegram' $telegram
}
if (-not (Get-ManagedProcess 'whatsapp')) {
    $whatsapp = Start-Process -FilePath $node.Source -ArgumentList @('--env-file=.env','whatsapp.js') -WorkingDirectory $whatsappDir -WindowStyle Hidden -RedirectStandardOutput (Join-Path $runDir 'whatsapp.out.log') -RedirectStandardError (Join-Path $runDir 'whatsapp.err.log') -PassThru
    Save-ManagedProcess 'whatsapp' $whatsapp
}

Start-Process 'http://127.0.0.1:8000'
Write-Host 'InnovateX local site: http://127.0.0.1:8000'
Write-Host 'Slang-AI bridge:      http://127.0.0.1:8001'
Write-Host 'Telegram and WhatsApp started in separate console windows. Scan the WhatsApp QR if requested.'
Write-Host 'Local mode only; no public tunnel was started.'
Write-Host 'Keep this computer on and online while you need the local bots to receive messages.'
