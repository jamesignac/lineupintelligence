param([string]$At = '07:00')
$ErrorActionPreference = 'Stop'
$taskRoot = Split-Path -Parent $PSScriptRoot
$taskScript = Join-Path $taskRoot 'scripts\update.ps1'
$taskAction = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$taskScript`"" -WorkingDirectory $taskRoot
$taskTrigger = New-ScheduledTaskTrigger -Daily -At $At
$taskSettings = New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Hours 4)
Register-ScheduledTask -TaskName 'LineupIntelligence daily NBA refresh' -Action $taskAction -Trigger $taskTrigger -Settings $taskSettings -Description 'Import completed NBA games and recent source corrections into the local LineupIntelligence database.' -Force | Out-Null
Write-Host "Daily update registered at $At in the Windows system timezone. The computer must be awake or the job will run when available. Set SCHEDULER_ENABLED=false in .env if you use this task instead of the API scheduler."
