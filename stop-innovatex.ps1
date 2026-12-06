$ErrorActionPreference = 'Stop'
$runDir = Join-Path $PSScriptRoot '.run'
foreach ($name in @('whatsapp','telegram','slang','website','tunnel')) {
    $pidFile = Join-Path $runDir "$name.pid"
    if (-not (Test-Path $pidFile)) { continue }
    $parts = (Get-Content -Raw $pidFile).Trim().Split('|')
    if ($parts.Count -eq 2) {
        try {
            $proc = Get-Process -Id ([int]$parts[0]) -ErrorAction Stop
            if ($proc.StartTime.ToUniversalTime().Ticks.ToString() -eq $parts[1]) {
                Stop-Process -Id $proc.Id -ErrorAction SilentlyContinue
            }
        } catch {}
    }
    Remove-Item -LiteralPath $pidFile -Force -ErrorAction SilentlyContinue
}
Write-Host 'Stopped InnovateX processes started by start-innovatex.ps1.'
Write-Host 'WhatsApp browser windows can take a few seconds to close.'
