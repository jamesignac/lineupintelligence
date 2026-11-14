param([int]$Port = 8000)
$ErrorActionPreference = 'Stop'
$taskRoot = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $taskRoot
$taskPython = Join-Path $taskRoot '.venv\Scripts\python.exe'
if (-not (Test-Path -LiteralPath $taskPython)) { throw 'Run .\scripts\setup.ps1 first.' }
if (-not (Test-Path -LiteralPath (Join-Path $taskRoot 'frontend\dist\index.html'))) {
    $taskPortableNode = Get-ChildItem -LiteralPath (Join-Path $taskRoot '.tools') -Directory -Filter 'node-*-win-x64' -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($taskPortableNode) { $env:Path = $taskPortableNode.FullName + ';' + $env:Path }
    npm.cmd run build --prefix frontend
    if ($LASTEXITCODE -ne 0) { throw 'React build failed.' }
}
Write-Host "LineupIntelligence: http://127.0.0.1:$Port"
& $taskPython -m uvicorn backend.main:app --host 127.0.0.1 --port $Port
