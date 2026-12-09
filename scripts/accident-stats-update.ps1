# 高雄交通事故地圖的自動更新（2026-11-30，桌機限定）：由排程工作 kbs0830_AccidentStats 每天凌晨呼叫。
#
# 做什麼：跟 aviation-stats-update.ps1 同一套流程（共用 scripts\lib\data-updater.ps1）——專屬 worktree <repo>\.data-updater 對齊 origin/main，
#   跑 scripts\build-kaohsiung-accidents.py --sync：
#   警政署每年才上架一包（114 年那包 2026-03-06 才出現，更新頻率「不定期」），整套 ZIP 約 300 MB、解析要 4 分鐘，所以每天只做輕量檢查：
#   各年 ZIP 的遠端大小有沒有變、上一個完整年度的新資料集有沒有上架（從 2027-01-01 起才會去找 115 年）。沒變就直接結束，只記一行 log。
#   有變 → 重新下載變動的 ZIP、整批重建 → 只有 public\accidents\kaohsiung.json 變動才往下 → 跑 src\features\kaohsiung-accidents\lib\model.test.ts
#   → commit → 推到 origin/main → CI 部署。
# 「上次建置時的 ZIP 大小」存在 data\cache\accident-zips\state.json（pending → built）：python 建好先記成 pending，這裡 commit／push 成功（或確認內容沒變）
#   才用 --accept-state 轉正；中途失敗就不轉正，隔天會再重建，不會漏。ZIP 快取也放在同一個資料夾（約 300 MB，gitignore 的 data\ 底下）。
# 任何一步失敗：不 commit、不推，寄失敗通知（key accident-update，24 小時冷卻）；恢復後補寄「已恢復」。
# log：logs\accident-stats-update.log
#
# 手動跑（Windows PowerShell 5.1）：
#   powershell -File scripts\accident-stats-update.ps1                 正常
#   powershell -File scripts\accident-stats-update.ps1 -NoPush         做到 commit 為止，不推
#   powershell -File scripts\accident-stats-update.ps1 -Force -PushRef tmp-accident-test   全部重建、推到暫時分支（端到端測試用；測完要刪遠端分支）
# ⚠️ 有中文，要存 UTF-8 with BOM。

param(
    [switch]$NoPush,
    [switch]$Force,
    [string]$PushRef = "main"
)

$ErrorActionPreference = "Continue"
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)

. (Join-Path $PSScriptRoot "lib\data-updater.ps1")
$repo = Split-Path -Parent $PSScriptRoot
Initialize-Updater -Repo $repo -LogName "accident-stats-update.log" -AlertKey "accident-update" -Label "高雄事故地圖" `
    -TaskName "kbs0830_AccidentStats" -ScriptRel "scripts\accident-stats-update.ps1"
$wt = $script:UpWt
$jsonRel = "public/accidents/kaohsiung.json"
$zipDir = Join-Path $repo "data\cache\accident-zips"
$pyScript = "scripts\build-kaohsiung-accidents.py"

Enter-UpdaterLock -StaleMinutes 120   # 第一次要下載約 300 MB 再解析，比航空久
Log "=== 高雄事故地圖更新開始（PushRef=$PushRef NoPush=$NoPush Force=$Force）==="

# 1. 專屬 worktree 對齊最新的 origin/main
Sync-UpdaterWorktree

# 2. 檢查上游、有變才重建（python 腳本內部判斷；沒變時印「沒有新資料」就結束，不動檔案）
$py = Get-UpdaterPython
$pyArgs = @($pyScript, "--sync", "--zip-dir", $zipDir)
if ($Force) { $pyArgs += "--force" }
$r = Invoke-Native -File $py -Arguments $pyArgs
foreach ($l in ($r.Out -split "`n")) { Log "  $l" }
if ($r.Code -ne 0) { Fail "$pyScript --sync" $r.Out }

function Confirm-State {
    # commit／push 成功、或確認內容沒變之後，才把「這次建置用的 ZIP 大小」記成已完成
    $a = Invoke-Native -File $py -Arguments @($pyScript, "--accept-state", "--zip-dir", $zipDir)
    if ($a.Code -ne 0) { Log "  ⚠️ --accept-state 失敗（下次會多重建一次，不影響資料）：$($a.Out)" }
}

$changed = @(Get-ChangedPaths)
if ($Force -and $changed.Count -eq 0) {
    # 端到端測試用：資料沒變時 -Force 重建出來的內容跟已提交的一樣（generated 也可能同一天），沒有差異可以 commit。
    # 把 generated 改成帶時間的標記，讓測試分支真的有東西可推。只有手動加 -Force 才會發生，排程不會
    $jp = Join-Path $wt $jsonRel
    $txt = [System.IO.File]::ReadAllText($jp, [System.Text.Encoding]::UTF8)
    $txt = [regex]::Replace($txt, '"generated":"[^"]*"', ('"generated":"' + (Get-Date -Format 'yyyy-MM-ddTHH:mm:ss') + '"'), 1)
    [System.IO.File]::WriteAllText($jp, $txt, [System.Text.UTF8Encoding]::new($false))
    Log "  -Force：generated 欄位改成帶時間的標記（測試用）"
    $changed = @(Get-ChangedPaths)
}
if ($changed.Count -eq 0) {
    Confirm-State
    Log "[OK] 沒有新資料（或重建後內容沒變），不動"
    Exit-Updater -Body "排程跑通了（目前沒有新資料要更新）。"
}

# 3. 安全檢查：只准動這一個檔案
if ($changed.Count -ne 1 -or $changed[0] -ne $jsonRel) {
    Invoke-WtGit checkout -- . | Out-Null
    Fail "變動的檔案不是預期的（只該有 $jsonRel）" ($changed -join "`n")
}
Log "  有新資料：$jsonRel 變動，開始驗證"

# 4. 單元測試（年份連續、各年死亡數對得上全國、排行不被預設座標灌水…）
$vitest = Join-Path $repo "node_modules\vitest\vitest.mjs"
$r = Invoke-Native -File "node" -Arguments @($vitest, "run", "src/features/kaohsiung-accidents/lib/model.test.ts")
if ($r.Code -ne 0) {
    Invoke-WtGit checkout -- . | Out-Null
    Fail "單元測試沒過（新資料不合理，沒有 commit）" $r.Out
}
Log "  單元測試通過"

# 5. commit
$yrs = [regex]::Match([System.IO.File]::ReadAllText((Join-Path $wt $jsonRel), [System.Text.Encoding]::UTF8), '"years":\[([\d,]+)\]').Groups[1].Value -split ","
$span = if ($yrs.Count -gt 1) { "$($yrs[0])～$($yrs[-1]) 年" } else { "" }
Save-UpdaterCommit -Files @($jsonRel) -Message "data(accidents): 高雄交通事故地圖更新（$span）`n`n由排程工作 kbs0830_AccidentStats 自動產生（scripts/accident-stats-update.ps1）：警政署資料有更新或有新年度資料集、build-kaohsiung-accidents.py 重建、model.test.ts 通過。"

# 6. 推上去
Push-Updater -PushRef $PushRef -NoPush:$NoPush
Confirm-State
Exit-Updater -Body "排程跑通了，資料已更新。"
