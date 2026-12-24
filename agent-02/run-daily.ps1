# Agent 02 daily run: rebuild the toolkit guide, then publish it if anything changed.
# Scheduled for 09:30 IST by the "ViZKiD Agent 02 - Toolkit Guide" task. The shared steps are in scripts/run-agent.ps1.
$ErrorActionPreference = 'Stop'
Start-Transcript -Path (Join-Path $PSScriptRoot 'last-run.log') -Force | Out-Null
try {
    Set-Location (Split-Path -Parent $PSScriptRoot)
    & ./scripts/run-agent.ps1 -Name 'Agent 02' -Script 'agent-02/update_toolkit_guide.py' -Message 'Agent 02: update toolkit guide' -Files 'toolkit-data.json', 'agents.json', 'agent-02/runs.json'
    $failed = ($LASTEXITCODE -ne 0)
    if ($failed) { exit 1 }
}
finally {
    Stop-Transcript | Out-Null
}
