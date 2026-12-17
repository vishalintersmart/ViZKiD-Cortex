# Phone push via ntfy.sh when Agent 03 has actionable advice it has not told you about yet.
# The topic name is the only secret (anyone who knows it can read and post), so it lives in agent-03/ntfy-topic.txt (git-ignored)
# or the VIZKID_NTFY_TOPIC environment variable, never in the repo. No topic: exit quietly.
param([switch]$Test)
$ErrorActionPreference = 'Stop'
$repo  = Split-Path -Parent $PSScriptRoot
$topic = $env:VIZKID_NTFY_TOPIC
$tf    = Join-Path $PSScriptRoot 'ntfy-topic.txt'
if (-not $topic -and (Test-Path $tf)) { $topic = (Get-Content $tf -Raw).Trim() }
if (-not $topic) { exit 0 }
$site = 'https://vishalintersmart.github.io/ViZKiD-Cortex/frontend-news.html'
$send = {
    param($title, $body)
    # HTTP headers must be plain ASCII; the body can carry any text.
    $h = @{ Title = ($title -replace '[^\x20-\x7E]', '-'); Click = $site; Tags = 'robot' }
    Invoke-RestMethod -Uri "https://ntfy.sh/$topic" -Method Post -Headers $h -Body ([Text.Encoding]::UTF8.GetBytes($body)) -TimeoutSec 20 | Out-Null
}
if ($Test) { & $send 'Agent 03 test' 'Phone notifications are connected.'; Write-Output 'test sent'; exit 0 }
$act = @((Get-Content (Join-Path $repo 'news-data.json') -Raw -Encoding UTF8 | ConvertFrom-Json).advice | Where-Object { $_.kind -ne 'review' })
if ($act.Count -eq 0) { exit 0 }
$text = ($act | ForEach-Object { $_.title } | Sort-Object) -join '|'
$key  = [BitConverter]::ToString([Security.Cryptography.SHA1]::Create().ComputeHash([Text.Encoding]::UTF8.GetBytes($text)))
$seen = Join-Path $PSScriptRoot 'last-ntfy.txt'
if ((Test-Path $seen) -and ((Get-Content $seen -Raw) -eq $key)) { exit 0 }   # same advice as last time: stay quiet
& $send "Agent 03: $($act.Count) toolkit update(s)" (($act | Select-Object -First 5 | ForEach-Object { '- ' + $_.title }) -join "`n")
Set-Content $seen $key -NoNewline
Write-Output 'ntfy sent'
