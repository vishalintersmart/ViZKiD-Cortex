# Agent 03 daily run on this PC: compare the news with what is installed here and write advice.
# Scheduled for 09:45 IST by the "ViZKiD Agent 03 - Frontend News" task. The shared steps are in scripts/run-agent.ps1.
$ErrorActionPreference = 'Stop'
Start-Transcript -Path (Join-Path $PSScriptRoot 'last-run.log') -Force | Out-Null
try {
    Set-Location (Split-Path -Parent $PSScriptRoot)
    & ./scripts/run-agent.ps1 -Name 'Agent 03' -Script 'agent-03/update_frontend_news.py' -Message 'Agent 03: toolkit advice' -Files 'news-data.json', 'agents.json', 'agent-03/runs.json', 'agent-03/advice-history.json'
    $failed = ($LASTEXITCODE -ne 0)
    try { powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'notify.ps1') } catch { }
    try { pwsh -NoProfile -File (Join-Path $PSScriptRoot 'ntfy.ps1') } catch { }
    if ($failed) { exit 1 }
}
finally {
    Stop-Transcript | Out-Null
}
