# Agent 04 daily run: write the one-line summary of what changed, then publish it.
# Scheduled for 10:00 IST (after Agents 02 and 03) by the "ViZKiD Agent 04 - Change Summary" task.
$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$log  = Join-Path $PSScriptRoot 'last-run.log'
Start-Transcript -Path $log -Force | Out-Null
try {
    Set-Location $repo
    git pull --rebase --autostash origin main
    python -I (Join-Path $PSScriptRoot 'summarize.py')
    $generatorFailed = ($LASTEXITCODE -ne 0)
    git add agents.json agent-04/summaries.json agent-04/snapshot.json agent-04/runs.json
    if (git status --porcelain) {
        $stamp = (Get-Date).ToString('yyyy-MM-dd')
        git commit -m "Agent 04: change summary ($stamp)"
        git push origin main
        if ($LASTEXITCODE -ne 0) { git pull --rebase --autostash origin main; git push origin main; if ($LASTEXITCODE -ne 0) { $generatorFailed = $true } }
    }
    if ($generatorFailed) { exit 1 }
}
finally {
    Stop-Transcript | Out-Null
}
