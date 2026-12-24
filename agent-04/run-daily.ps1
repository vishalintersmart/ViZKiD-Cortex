# Agent 04 daily run: write the one-line summary of what changed. GitHub Actions runs it too, so this is optional.
# Scheduled for 10:00 IST by the "ViZKiD Agent 04 - Change Summary" task. The shared steps are in scripts/run-agent.ps1.
$ErrorActionPreference = 'Stop'
Start-Transcript -Path (Join-Path $PSScriptRoot 'last-run.log') -Force | Out-Null
try {
    Set-Location (Split-Path -Parent $PSScriptRoot)
    & ./scripts/run-agent.ps1 -Name 'Agent 04' -Script 'agent-04/summarize.py' -Message 'Agent 04: change summary' -Files 'agents.json', 'agent-04/summaries.json', 'agent-04/snapshot.json', 'agent-04/runs.json'
    $failed = ($LASTEXITCODE -ne 0)
    if ($failed) { exit 1 }
}
finally {
    Stop-Transcript | Out-Null
}
