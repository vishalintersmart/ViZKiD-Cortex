# Agent 02 daily run: rebuild the toolkit guide, then publish it if anything changed.
# Scheduled for 09:30 IST by the "ViZKiD Agent 02 - Toolkit Guide" task.
$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$log  = Join-Path $PSScriptRoot 'last-run.log'
Start-Transcript -Path $log -Force | Out-Null
try {
    Set-Location $repo
    git pull --rebase --autostash origin main
    python -I (Join-Path $PSScriptRoot 'update_toolkit_guide.py')
    $generatorFailed = ($LASTEXITCODE -ne 0)
    git add toolkit-data.json agents.json agent-02/runs.json
    if (git status --porcelain) {
        $stamp = (Get-Date).ToString('yyyy-MM-dd')
        git commit -m "Agent 02: update toolkit guide ($stamp)"
        git push origin main
        if ($LASTEXITCODE -ne 0) { git pull --rebase --autostash origin main; git push origin main; if ($LASTEXITCODE -ne 0) { $generatorFailed = $true } }
    }
    if ($generatorFailed) { exit 1 }
}
finally {
    Stop-Transcript | Out-Null
}
