$ErrorActionPreference = 'Stop'
$name = 'FarmConnect Daily PostgreSQL Backup'
if ((Get-TimeZone).Id -ne 'India Standard Time') {
    throw 'Set the Windows time zone to India Standard Time before registering this task.'
}
if (Get-ScheduledTask -TaskPath '\' | Where-Object TaskName -eq $name) {
    throw 'The FarmConnect backup task already exists. Review it in Task Scheduler first.'
}
$node = (Get-Command node.exe -CommandType Application | Select-Object -First 1).Source
Push-Location $PSScriptRoot
try {
    & $node --env-file=.env -e "const pool = require('./database').runtimePool(process.env); require('./postgres-recovery'); if (process.env.DB_ENGINE !== 'postgres') throw Error('Set DB_ENGINE=postgres'); pool.end()"
    if ($LASTEXITCODE -ne 0) { throw 'Check the backend configuration and installed dependencies.' }
} finally {
    Pop-Location
}
$action = New-ScheduledTaskAction -Execute $node -WorkingDirectory $PSScriptRoot `
    -Argument '--env-file=.env postgres-recovery.js scheduled --confirm'
$trigger = New-ScheduledTaskTrigger -Daily -At '21:00'
$principal = New-ScheduledTaskPrincipal -UserId ([Security.Principal.WindowsIdentity]::GetCurrent().Name) `
    -LogonType Interactive -RunLevel Limited
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew `
    -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Hours 1) `
    -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 15)
Register-ScheduledTask -TaskName $name -Action $action -Trigger $trigger -Principal $principal `
    -Settings $settings -Description 'Back up FarmConnect and verify offline. Keep the latest 30 successful scheduled snapshots.'
