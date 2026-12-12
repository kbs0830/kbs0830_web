# 台日航班表（TDX 航空表定）的自動更新（2026-12-06，桌機限定）：由排程工作 kbs0830_AirSchedule 每週一凌晨呼叫。
#
# 做什麼：在專屬的 worktree（<repo>\.data-updater，gitignore）checkout 最新的 origin/main，
#   跑 scripts\build-air-schedule.mjs（1 個 TDX 請求，約 4 萬列 → 台灣⇄日本約 1.3 萬列 → public\air-schedule\tw-jp.json＋tw-jp-weekly.json）→ 有變動才往下：
#   變動的檔案只能是這兩個（白名單 $allowed）→ 跑相關單元測試（班次資料完整性、航線頁、直飛總表）→ commit → 推到 origin/main → CI 部署。
#   檔案內容含「建置日」，所以每次都會變；為什麼是每週不是每天：班表一週一個週期，每天推 commit 只會讓部署白跑。
# TDX 金鑰由 build-air-schedule.mjs 自己從 .env.local 讀（往上層找得到正式站那份）；這把金鑰全站共用、每分鐘 5 次，這支一次只用 1 個請求。
# 任何一步失敗：不 commit、不推，寄失敗通知（同一個問題 24 小時只寄一次），下次再試。
# 共用的部分（worktree、鎖、失敗通知、commit、push）在 scripts\lib\data-updater.ps1。log：logs\air-schedule-update.log
#
# 手動跑（Windows PowerShell 5.1）：
#   powershell -File scripts\air-schedule-update.ps1            正常
#   powershell -File scripts\air-schedule-update.ps1 -NoPush    做到 commit 為止，不推
# ⚠️ 有中文，要存 UTF-8 with BOM。

param(
    [switch]$NoPush,
    [string]$PushRef = "main"
)

$ErrorActionPreference = "Continue"
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)

. (Join-Path $PSScriptRoot "lib\data-updater.ps1")
$repo = Split-Path -Parent $PSScriptRoot
Initialize-Updater -Repo $repo -LogName "air-schedule-update.log" -AlertKey "air-schedule-update" -Label "台日航班表" `
    -TaskName "kbs0830_AirSchedule" -ScriptRel "scripts\air-schedule-update.ps1"
$wt = $script:UpWt
$jsonRel = "public/air-schedule/tw-jp.json"
# 2026-12-12：每週班次（航線 × 營運班號 × 週，排到季末）也一起 commit，它的 git 歷史就是「台日直飛航線變化」的快照庫（比對：scripts/lib/route-changes.js）
$weeklyRel = "public/air-schedule/tw-jp-weekly.json"
$allowed = @($jsonRel, $weeklyRel)

Enter-UpdaterLock
Log "=== 台日航班表更新開始（PushRef=$PushRef NoPush=$NoPush）==="

Sync-UpdaterWorktree

$r = Invoke-Native -File "node" -Arguments @("scripts\build-air-schedule.mjs")
foreach ($l in ($r.Out -split "`n")) { Log "  $l" }
if ($r.Code -ne 0) { Fail "build-air-schedule.mjs" $r.Out }

$changed = @(Get-ChangedPaths)
if ($changed.Count -eq 0) {
    Log "[OK] 沒有變動，不動"
    Exit-Updater -Body "排程跑通了（班表沒有變動）。"
}
$unexpected = @($changed | Where-Object { $allowed -notcontains $_ })
if ($changed.Count -gt $allowed.Count -or $unexpected.Count -gt 0) {
    Invoke-WtGit checkout -- . | Out-Null
    Fail "變動的檔案不是預期的（只該有 $($allowed -join '、')）" ($changed -join "`n")
}
Log "  有新資料：$($changed -join '、') 變動，開始驗證"

$vitest = Join-Path $repo "node_modules\vitest\vitest.mjs"
$r = Invoke-Native -File "node" -Arguments @($vitest, "run", "src/features/airport-distance/lib/popular-routes.test.ts", "src/features/direct-flights-japan/lib/direct-flights-japan.test.ts")
if ($r.Code -ne 0) {
    Invoke-WtGit checkout -- . | Out-Null
    Fail "單元測試沒過（新資料不合理，沒有 commit）" $r.Out
}
Log "  單元測試通過"

$j = Get-Content -Raw -Encoding UTF8 (Join-Path $wt $jsonRel) | ConvertFrom-Json
Save-UpdaterCommit -Files $changed -Message "data(air): 台日航班表更新（TDX 航空表定，建置日 $($j.generated)）`n`n由排程工作 kbs0830_AirSchedule 自動產生（scripts/air-schedule-update.ps1）：build-air-schedule.mjs 重建、航線與直飛總表單元測試通過。"

Push-Updater -PushRef $PushRef -NoPush:$NoPush
Exit-Updater -Body "排程跑通了，班表已更新。"
