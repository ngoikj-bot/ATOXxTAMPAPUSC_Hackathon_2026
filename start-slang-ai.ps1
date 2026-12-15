$ErrorActionPreference = 'Stop'
$serviceDir = Join-Path $PSScriptRoot 'bot-and-ai\Slang-AI'
$python = $null
foreach ($candidate in @(
    (Join-Path $serviceDir '.venv\Scripts\python.exe'),
    (Join-Path $serviceDir '.venv313\Scripts\python.exe')
)) {
    if (-not (Test-Path -LiteralPath $candidate)) { continue }
    & $candidate -c 'from dotenv import load_dotenv; from google import genai' *> $null
    if ($LASTEXITCODE -eq 0) { $python = $candidate; break }
}
$healthUrl = 'http://127.0.0.1:8001/health'

if (-not $python) {
    throw 'No usable Slang-AI Python environment was found. Run: python -m pip install -r "bot-and-ai\Slang-AI\requirements.txt"'
}

try {
    $health = Invoke-RestMethod -Uri $healthUrl -TimeoutSec 2
    if ($health.translatorReady) {
        Write-Output 'Slang-AI is already running at http://127.0.0.1:8001'
        exit 0
    }
} catch {}

Start-Process -FilePath $python -ArgumentList 'slang_ai_api.py' -WorkingDirectory $serviceDir -WindowStyle Hidden

for ($attempt = 0; $attempt -lt 30; $attempt++) {
    Start-Sleep -Milliseconds 500
    try {
        $health = Invoke-RestMethod -Uri $healthUrl -TimeoutSec 2
        if ($health.translatorReady) {
            Write-Output 'Slang-AI is running at http://127.0.0.1:8001'
            exit 0
        }
    } catch {}
}

throw 'Slang-AI did not start. Check that the GEMINI_API_KEY is set in bot-and-ai\Slang-AI\.env.'
