param([string]$Season = '')
$ErrorActionPreference = 'Stop'
$taskRoot = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $taskRoot
$taskPython = Join-Path $taskRoot '.venv\Scripts\python.exe'
New-Item -ItemType Directory -Force -Path (Join-Path $taskRoot 'data') | Out-Null
if ($Season -and $Season -notmatch '^20\d{2}-\d{2}$') { throw 'Season must look like 2026-27.' }
if (-not $Season) {
    $taskHistory = Start-Process -FilePath $taskPython -ArgumentList @('-m','backend.pipeline','--history','--recent') -WorkingDirectory $taskRoot -WindowStyle Hidden -Wait -PassThru -RedirectStandardOutput (Join-Path $taskRoot 'data\daily-history.stdout.log') -RedirectStandardError (Join-Path $taskRoot 'data\daily-history.stderr.log')
    exit $taskHistory.ExitCode
}
$taskArgs = @('-m', 'backend.pipeline', '--recent')
if ($Season) { $taskArgs += @('--season', $Season) }
$taskRegular = Start-Process -FilePath $taskPython -ArgumentList $taskArgs -WorkingDirectory $taskRoot -WindowStyle Hidden -Wait -PassThru -RedirectStandardOutput (Join-Path $taskRoot 'data\daily-regular.stdout.log') -RedirectStandardError (Join-Path $taskRoot 'data\daily-regular.stderr.log')
$taskRegularExit = $taskRegular.ExitCode
$taskPlayoffs = Start-Process -FilePath $taskPython -ArgumentList ($taskArgs + @('--type', 'Playoffs')) -WorkingDirectory $taskRoot -WindowStyle Hidden -Wait -PassThru -RedirectStandardOutput (Join-Path $taskRoot 'data\daily-playoffs.stdout.log') -RedirectStandardError (Join-Path $taskRoot 'data\daily-playoffs.stderr.log')
if ($taskRegularExit -ne 0) { exit $taskRegularExit }
exit $taskPlayoffs.ExitCode
