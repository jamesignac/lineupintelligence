param([switch]$ImportSample)
$ErrorActionPreference = 'Stop'
$taskRoot = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $taskRoot
if (-not (Test-Path -LiteralPath '.venv\Scripts\python.exe')) {
    python -m venv .venv
    if ($LASTEXITCODE -ne 0) { throw 'Python 3.11 or newer is required.' }
}
$taskPython = Join-Path $taskRoot '.venv\Scripts\python.exe'
& $taskPython -m pip install -r requirements.lock.txt
if ($LASTEXITCODE -ne 0) { throw 'Python dependency installation failed.' }
$taskPortableNode = Get-ChildItem -LiteralPath (Join-Path $taskRoot '.tools') -Directory -Filter 'node-*-win-x64' -ErrorAction SilentlyContinue | Select-Object -First 1
if ($taskPortableNode) { $env:Path = $taskPortableNode.FullName + ';' + $env:Path }
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw 'Install Node.js 22.12+ or Node.js 24 LTS, then run setup again.' }
npm.cmd ci --prefix frontend
if ($LASTEXITCODE -ne 0) { throw 'React dependency installation failed.' }
npm.cmd run build --prefix frontend
if ($LASTEXITCODE -ne 0) { throw 'React build failed.' }
if ($ImportSample) {
    & $taskPython -m backend.pipeline --recent --limit 30
    if ($LASTEXITCODE -ne 0) { Write-Warning 'Some games could not be imported. Inspect the import report; validated games remain available.' }
}
Write-Host 'Ready. Start the app with .\scripts\run.ps1'
