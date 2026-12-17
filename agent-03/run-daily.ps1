# Agent 03 daily run: collect frontend AI news and advice for the toolkit guide, then publish it if anything changed.
# Scheduled for 09:45 IST by the "ViZKiD Agent 03 - Frontend News" task.
$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$log  = Join-Path $PSScriptRoot 'last-run.log'
Start-Transcript -Path $log -Force | Out-Null
try {
    Set-Location $repo
    git pull --rebase --autostash origin main
    python -I (Join-Path $PSScriptRoot 'update_frontend_news.py')
    $generatorFailed = ($LASTEXITCODE -ne 0)
    git add news-data.json agents.json agent-03/runs.json agent-03/advice-history.json
    if (git status --porcelain) {
        $stamp = (Get-Date).ToString('yyyy-MM-dd')
        git commit -m "Agent 03: frontend AI news ($stamp)"
        git push origin main
        if ($LASTEXITCODE -ne 0) { git pull --rebase --autostash origin main; git push origin main; if ($LASTEXITCODE -ne 0) { $generatorFailed = $true } }
    }
    try { powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'notify.ps1') } catch { }
    try { pwsh -NoProfile -File (Join-Path $PSScriptRoot 'ntfy.ps1') } catch { }
    if ($generatorFailed) { exit 1 }
}
finally {
    Stop-Transcript | Out-Null
}
