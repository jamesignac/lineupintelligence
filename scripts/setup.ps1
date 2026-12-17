param([switch]$ImportSample)
$ErrorActionPreference = 'Stop'
$taskRoot = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $taskRoot
$taskPortableNode = Get-ChildItem -LiteralPath (Join-Path $taskRoot '.tools') -Directory -Filter 'node-*-win-x64' -ErrorAction SilentlyContinue | Select-Object -First 1
if ($taskPortableNode) { $env:Path = $taskPortableNode.FullName + ';' + $env:Path }
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw 'Install Node.js 24 and reopen PowerShell.' }
node .\start.mjs --setup
if ($LASTEXITCODE -ne 0) { throw 'LineupIntelligence setup failed.' }
if ($ImportSample) {
    & .\.venv\Scripts\python.exe -m backend.pipeline --recent --limit 30
    if ($LASTEXITCODE -ne 0) { Write-Warning 'Some games could not be imported. Inspect the import report; validated games remain available.' }
}
Write-Host 'Ready. Start the app with .\start.cmd or node start.mjs'
