# Shared by the run-daily.ps1 of agents 02, 03 and 04: pull, run the generator, publish what it wrote.
# Exits 1 on failure. Never leaves the repo half way through a rebase (that would block every later run),
# and only ever discards the generated files it was given, never other work in the folder.
param([string]$Name, [string]$Script, [string[]]$Files, [string]$Message)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $false   # exit codes are checked by hand below

function Sync-Repo {
    git pull --rebase --autostash origin main | Out-Host
    if ($LASTEXITCODE -eq 0) { return $true }
    if ((Test-Path '.git/rebase-merge') -or (Test-Path '.git/rebase-apply')) { git rebase --abort | Out-Host }
    return $false
}
function Invoke-Generator {
    python -I $Script | Out-Host
    $script:ok = ($LASTEXITCODE -eq 0)
    git add -- $Files
    git diff --cached --quiet -- $Files
    if ($LASTEXITCODE -eq 0) { return $false }   # nothing changed
    git commit -m "$Message ($((Get-Date).ToString('yyyy-MM-dd')))" -- $Files | Out-Host
    return $true
}
$ok = $false

$branch = git rev-parse --abbrev-ref HEAD
if ($branch -ne 'main') { Write-Host "${Name}: the repo is on '$branch', not main. Nothing was run."; exit 1 }
if (-not (Sync-Repo)) { Write-Host "${Name}: could not pull from GitHub. Nothing was run. Check 'git status' in this folder."; exit 1 }

if (Invoke-Generator) {
    $pushed = $false
    foreach ($try in 1..3) {
        git push origin main | Out-Host
        if ($LASTEXITCODE -eq 0) { $pushed = $true; break }
        if (Sync-Repo) { continue }
        # GitHub has newer copies of the same generated files: take those, then build ours again on top.
        git reset --mixed HEAD~1 | Out-Host
        git checkout -- $Files
        if (-not (Sync-Repo)) { break }
        if (-not (Invoke-Generator)) { $pushed = $true; break }
    }
    if (-not $pushed) { Write-Host "${Name}: could not push to GitHub."; $ok = $false }
}
if (-not $ok) { exit 1 }
exit 0
