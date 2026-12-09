# 台日航空旅客統計的自動更新（2026-11-30，桌機限定）：由排程工作 kbs0830_AviationStats 每天凌晨呼叫。
#
# 做什麼：在專屬的 worktree（<repo>\.data-updater，gitignore；跟 .live、.pr-check、.preview 同一種做法）checkout 最新的 origin/main，
#   跑 scripts\build-aviation-stats.py（下載民航局＋JNTO 的最新檔）→ 有變動才往下：
#   只有 src\features\air-travel-stats\data\aviation-stats.json 這一個檔案有變 → 跑它的單元測試（資料完整性）→ commit → 推到 origin/main → CI 部署。
#   沒有新資料（JNTO 約每月中旬、民航局約每月 25 日更新）就什麼都不做，只記一行 log。
# 為什麼不在正式站資料夾直接改：部署只 build「已 push」的程式碼，在那邊改 tracked 檔案會擋住部署更新正式站資料夾。
# 任何一步失敗：不 commit、不推，寄一封失敗通知（Send-Alert，同一個問題 24 小時內只寄一次），下次再試；恢復後補寄「已恢復」。
# 共用的部分（worktree、鎖、失敗通知、commit、push）在 scripts\lib\data-updater.ps1，跟 accident-stats-update.ps1 共用。
# log：logs\aviation-stats-update.log
#
# 手動跑（Windows PowerShell 5.1）：
#   powershell -File scripts\aviation-stats-update.ps1                 正常（有新資料就推到 main）
#   powershell -File scripts\aviation-stats-update.ps1 -NoPush         做到 commit 為止，不推
#   powershell -File scripts\aviation-stats-update.ps1 -Force -PushRef tmp-aviation-test   資料沒變也強制產生變動、推到暫時分支（端到端測試用）
# ⚠️ 有中文，要存 UTF-8 with BOM（桌機排程用 Windows PowerShell 5.1，沒 BOM 會當 Big5 讀）。

param(
    [switch]$NoPush,
    [switch]$Force,
    [string]$PushRef = "main"
)

$ErrorActionPreference = "Continue"   # 原生指令（git、python）寫 stderr 不能讓腳本直接中斷；改用 $LASTEXITCODE 判斷
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)

. (Join-Path $PSScriptRoot "lib\data-updater.ps1")
$repo = Split-Path -Parent $PSScriptRoot
Initialize-Updater -Repo $repo -LogName "aviation-stats-update.log" -AlertKey "aviation-update" -Label "航空統計" `
    -TaskName "kbs0830_AviationStats" -ScriptRel "scripts\aviation-stats-update.ps1"
$wt = $script:UpWt
$jsonRel = "src/features/air-travel-stats/data/aviation-stats.json"

Enter-UpdaterLock
Log "=== 航空統計更新開始（PushRef=$PushRef NoPush=$NoPush Force=$Force）==="

# 1. 專屬 worktree 對齊最新的 origin/main
Sync-UpdaterWorktree

# 2. 下載並整理（資料沒變時 python 腳本不動檔案）
$py = Get-UpdaterPython
$pyArgs = @("scripts\build-aviation-stats.py")
if ($Force) { $pyArgs += "--force" }
$r = Invoke-Native -File $py -Arguments $pyArgs
foreach ($l in ($r.Out -split "`n")) { Log "  $l" }
if ($r.Code -ne 0) { Fail "build-aviation-stats.py" $r.Out }

$changed = @(Get-ChangedPaths)
if ($Force -and $changed.Count -eq 0) {
    # 端到端測試用：資料沒變時 -Force 只會讓 python 重寫一模一樣的檔案（連 updated 日期都可能跟已提交的同一天），沒有差異可以 commit。
    # 這裡把 updated 改成帶時間的標記，讓測試分支真的有東西可推。只有手動加 -Force 才會發生，排程不會
    $jp = Join-Path $wt $jsonRel
    $txt = [System.IO.File]::ReadAllText($jp, [System.Text.Encoding]::UTF8)
    $txt = [regex]::Replace($txt, '"updated":"[^"]*"', ('"updated":"' + (Get-Date -Format 'yyyy-MM-ddTHH:mm:ss') + '"'), 1)
    [System.IO.File]::WriteAllText($jp, $txt, [System.Text.UTF8Encoding]::new($false))
    Log "  -Force：updated 欄位改成帶時間的標記（測試用）"
    $changed = @(Get-ChangedPaths)
}
if ($changed.Count -eq 0) {
    Log "[OK] 沒有新資料，不動"
    Exit-Updater -Body "排程跑通了（目前沒有新資料要更新）。"
}

# 3. 安全檢查：只准動這一個檔案
if ($changed.Count -ne 1 -or $changed[0] -ne $jsonRel) {
    Invoke-WtGit checkout -- . | Out-Null
    Fail "變動的檔案不是預期的（只該有 $jsonRel）" ($changed -join "`n")
}
Log "  有新資料：$jsonRel 變動，開始驗證"

# 4. 單元測試（資料完整性：月份連續、各機場加總＝當月總計…）。worktree 在正式站資料夾底下，node_modules 往上層找得到
$vitest = Join-Path $repo "node_modules\vitest\vitest.mjs"
$r = Invoke-Native -File "node" -Arguments @($vitest, "run", "src/features/air-travel-stats/lib/aviation-stats.test.ts")
if ($r.Code -ne 0) {
    Invoke-WtGit checkout -- . | Out-Null
    Fail "單元測試沒過（新資料不合理，沒有 commit）" $r.Out
}
Log "  單元測試通過"

# 5. commit
$j = Get-Content -Raw -Encoding UTF8 (Join-Path $wt $jsonRel) | ConvertFrom-Json
Save-UpdaterCommit -Files @($jsonRel) -Message "data(aviation): 台日航空旅客統計更新（JNTO 到 $($j.jnto.through)、民航局 $($j.caa.period)）`n`n由排程工作 kbs0830_AviationStats 自動產生（scripts/aviation-stats-update.ps1）：build-aviation-stats.py 抓到新資料、資料完整性單元測試通過。"

# 6. 推上去
Push-Updater -PushRef $PushRef -NoPush:$NoPush
Exit-Updater -Body "排程跑通了，資料已更新。"
