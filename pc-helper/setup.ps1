# Sets up the PC helper for the Cortex voice assistant.
#   pwsh -File pc-helper/setup.ps1            shows your code and starts the helper in this window
#   pwsh -File pc-helper/setup.ps1 -Startup   also starts it hidden every time you sign in
#   pwsh -File pc-helper/setup.ps1 -NewCode   makes a new code (the old one stops working)
#   pwsh -File pc-helper/setup.ps1 -Remove    stops it and removes the sign-in start
param([switch]$Startup, [switch]$NewCode, [switch]$Remove)
$ErrorActionPreference = 'Stop'
$task = 'ViZKiD PC Helper'
$local = Join-Path $PSScriptRoot 'local.json'

if ($Remove) {
  if (Get-ScheduledTask -TaskName $task -ErrorAction SilentlyContinue) { Stop-ScheduledTask -TaskName $task; Unregister-ScheduledTask -TaskName $task -Confirm:$false }
  Write-Host 'Removed. Your list and code are still in local.json; delete that file to forget them.'
  return
}
$node = (Get-Command node -ErrorAction SilentlyContinue).Source
if (-not $node) { Write-Host 'Node is not installed. Install it with: winget install OpenJS.NodeJS.LTS'; exit 1 }

if (Test-Path $local) { $cfg = Get-Content $local -Raw -Encoding utf8 | ConvertFrom-Json }
else {
  # what "open ..." may start. Edit local.json to add your own: a name, then a program, folder or web address.
  $cfg = [pscustomobject]@{ code = ''; open = [ordered]@{
    'Chrome' = 'chrome.exe'; 'Edge' = 'msedge.exe'; 'VS Code' = 'vscode://'; 'Notepad' = 'notepad.exe'; 'Calculator' = 'calc.exe'
    'Files' = 'explorer.exe'; 'Downloads' = 'shell:Downloads'; 'Settings' = 'ms-settings:'; 'Gmail' = 'https://mail.google.com/'
  } }
}
if ($NewCode -or -not $cfg.code) {
  $bytes = New-Object byte[] 24
  $rng = [Security.Cryptography.RandomNumberGenerator]::Create(); $rng.GetBytes($bytes); $rng.Dispose()
  $cfg.code = [Convert]::ToBase64String($bytes).Replace('+', '-').Replace('/', '_')
}
$cfg | ConvertTo-Json -Depth 4 | Set-Content $local -Encoding utf8

Write-Host ''
Write-Host 'Your code. Paste it on the Cortex site: voice button, Settings, PC helper code.'
Write-Host "  $($cfg.code)" -ForegroundColor Cyan
Write-Host 'Keep it private. It is stored only in pc-helper/local.json, which git ignores.'
Write-Host ''

$helper = Join-Path $PSScriptRoot 'helper.mjs'
if ($Startup) {
  $act = New-ScheduledTaskAction -Execute 'conhost.exe' -Argument "--headless `"$node`" `"$helper`"" -WorkingDirectory $PSScriptRoot
  $when = New-ScheduledTaskTrigger -AtLogOn -User "$env:USERDOMAIN\$env:USERNAME"
  $set = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew
  Register-ScheduledTask -TaskName $task -Action $act -Trigger $when -Settings $set -Force | Out-Null
  Start-ScheduledTask -TaskName $task
  Write-Host 'The helper is running and will start each time you sign in.'
} else { & $node $helper }
