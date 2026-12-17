param([int]$Port = 8000)
$ErrorActionPreference = 'Stop'
$taskRoot = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $taskRoot
$taskPython = Join-Path $taskRoot '.venv\Scripts\python.exe'
if (-not (Test-Path -LiteralPath $taskPython) -or -not (Test-Path -LiteralPath 'frontend\dist\index.html')) {
    & (Join-Path $PSScriptRoot 'setup.ps1')
}
Write-Host "LineupIntelligence: http://127.0.0.1:$Port"
& $taskPython -m uvicorn backend.main:app --host 127.0.0.1 --port $Port
