# Desktop toast when Agent 03 has actionable advice it has not told you about yet.
# Runs in Windows PowerShell 5.1 because the toast API is not available in PowerShell 7.
$repo = Split-Path -Parent $PSScriptRoot
$seen = Join-Path $PSScriptRoot 'last-notified.txt'
$act  = @((Get-Content (Join-Path $repo 'news-data.json') -Raw -Encoding UTF8 | ConvertFrom-Json).advice | Where-Object { $_.kind -ne 'review' })
if ($act.Count -eq 0) { exit 0 }
$text = ($act | ForEach-Object { $_.title } | Sort-Object) -join '|'
$key  = [BitConverter]::ToString([Security.Cryptography.SHA1]::Create().ComputeHash([Text.Encoding]::UTF8.GetBytes($text)))   # hash: avoids ANSI/UTF-8 mismatches
if ((Test-Path $seen) -and ((Get-Content $seen -Raw) -eq $key)) { exit 0 }   # same advice as last time: stay quiet
$null = [Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime]
$null = [Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime]
$esc  = { param($t) [System.Security.SecurityElement]::Escape($t) }
$xml  = New-Object Windows.Data.Xml.Dom.XmlDocument
$xml.LoadXml("<toast launch='https://vishalintersmart.github.io/ViZKiD-Cortex/frontend-news.html' activationType='protocol'><visual><binding template='ToastGeneric'><text>Agent 03: $($act.Count) toolkit update(s)</text><text>$(& $esc (($act | Select-Object -First 3 | ForEach-Object { $_.title }) -join '; '))</text></binding></visual></toast>")
$appId = '{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\WindowsPowerShell\v1.0\powershell.exe'
[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($appId).Show([Windows.UI.Notifications.ToastNotification]::new($xml))
Set-Content $seen $key -NoNewline
Write-Output 'toast shown'
