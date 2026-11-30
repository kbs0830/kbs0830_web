# 台日航空旅客統計的自動更新（2026-11-30，桌機限定）：由排程工作 kbs0830_AviationStats 每天凌晨呼叫。
#
# 做什麼：在專屬的 worktree（<repo>\.data-updater，gitignore；跟 .live、.pr-check、.preview 同一種做法）checkout 最新的 origin/main，
#   跑 scripts\build-aviation-stats.py（下載民航局＋JNTO 的最新檔）→ 有變動才往下：
#   只有 src\lib\travel\aviation-stats.json 這一個檔案有變 → 跑它的單元測試（資料完整性）→ commit → 推到 origin/main → CI 部署。
#   沒有新資料（JNTO 約每月中旬、民航局約每月 25 日更新）就什麼都不做，只記一行 log。
# 為什麼不在正式站資料夾直接改：部署只 build「已 push」的程式碼，在那邊改 tracked 檔案會擋住部署更新正式站資料夾。
# 任何一步失敗：不 commit、不推，寄一封失敗通知（Send-Alert，同一個問題 24 小時內只寄一次），下次再試；恢復後補寄「已恢復」。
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
$env:PYTHONUTF8 = "1"
$env:GIT_TERMINAL_PROMPT = "0"        # 沒有人可以回答密碼提示；認證失敗就直接失敗

$repo = Split-Path -Parent $PSScriptRoot
$wt = Join-Path $repo ".data-updater"
$logFile = Join-Path $repo "logs\aviation-stats-update.log"
$lockFile = Join-Path $repo "data\alerts\aviation-update.lock"
$jsonRel = "src/lib/travel/aviation-stats.json"
$alertKey = "aviation-update"

. (Join-Path $PSScriptRoot "lib\logger.ps1")
. (Join-Path $PSScriptRoot "lib\notify.ps1")
function Log($msg) { Write-TimestampedLog -LogFile $logFile -Message $msg }

# ⚠️ 函式不能叫 Git：PowerShell 的指令名稱不分大小寫、函式優先於外部程式，會把 `& git` 也攔走（變成無限遞迴，兩分鐘後才爆，2026-11-30 踩到）
# 跑原生指令，回傳 @{ Code; Out }。不用 try/catch 包 $ErrorActionPreference：2>&1 之後 stderr 變成字串，不會觸發錯誤
function Invoke-Native {
    param([string]$File, [string[]]$Arguments, [string]$WorkDir = $wt)
    Push-Location $WorkDir
    $global:LASTEXITCODE = 0   # 原生指令沒跑起來時不要沿用上一個指令的結果
    try {
        $lines = & $File @Arguments 2>&1 | ForEach-Object { "$_" }
        $code = $LASTEXITCODE
    } finally { Pop-Location }
    return @{ Code = $code; Out = (($lines | Out-String).Trim()) }
}
function Invoke-WtGit { param([Parameter(ValueFromRemainingArguments)] [string[]]$GitArgs) return (Invoke-Native -File "git" -Arguments (@("-C", $wt) + $GitArgs) -WorkDir $repo) }

function Fail($what, $detail) {
    $tail = if ($detail) { (($detail -split "`n") | Select-Object -Last 15) -join "`n" } else { "" }
    Log "[FAIL] $what`n$tail"
    $r = Send-Alert -Key $alertKey -Subject "航空統計自動更新失敗：$what" -CooldownMinutes 1440 -Body "排程 kbs0830_AviationStats 失敗，資料沒有更新（也沒有推上去）。`n`n步驟：$what`n`n$tail`n`nlog：logs\aviation-stats-update.log`n重跑：powershell -File scripts\aviation-stats-update.ps1"
    Log "  通知：$r"
    Remove-Item $lockFile -ErrorAction SilentlyContinue
    exit 1
}

# 一次只跑一個（手動跑跟排程撞在一起、或上一次卡住）
New-Item -ItemType Directory -Force -Path (Split-Path $lockFile) | Out-Null
if ((Test-Path $lockFile) -and (Get-Item $lockFile).LastWriteTime -gt (Get-Date).AddMinutes(-60)) {
    Log "[SKIP] 另一個更新還在跑（$lockFile，60 分鐘內）"
    exit 0
}
Set-Content -Path $lockFile -Value (Get-Date -Format o)

Log "=== 航空統計更新開始（PushRef=$PushRef NoPush=$NoPush Force=$Force）==="

# 1. 專屬 worktree 對齊最新的 origin/main
$r = Invoke-Native -File "git" -Arguments @("-C", $repo, "fetch", "origin", "main", "--quiet") -WorkDir $repo
if ($r.Code -ne 0) { Fail "git fetch" $r.Out }
if (-not (Test-Path (Join-Path $wt ".git"))) {
    Invoke-Native -File "git" -Arguments @("-C", $repo, "worktree", "prune") -WorkDir $repo | Out-Null
    $r = Invoke-Native -File "git" -Arguments @("-C", $repo, "worktree", "add", "--detach", $wt, "origin/main") -WorkDir $repo
    if ($r.Code -ne 0) { Fail "建立 .data-updater worktree" $r.Out }
} else {
    $r = Invoke-WtGit reset --hard origin/main --quiet
    if ($r.Code -ne 0) { Fail "worktree 對齊 origin/main" $r.Out }
    Invoke-WtGit clean -fdq | Out-Null
}

# 2. 下載並整理（資料沒變時 python 腳本不動檔案）
$py = (Get-Command python3 -ErrorAction SilentlyContinue).Source
if (-not $py) { $py = Join-Path $env:LOCALAPPDATA "Python\bin\python3.exe" }
if (-not (Test-Path $py)) { Fail "找不到 python3" "已找過 PATH 與 $py" }
$args2 = @("scripts\build-aviation-stats.py")
if ($Force) { $args2 += "--force" }
$r = Invoke-Native -File $py -Arguments $args2
foreach ($l in ($r.Out -split "`n")) { Log "  $l" }
if ($r.Code -ne 0) { Fail "build-aviation-stats.py" $r.Out }

$st = Invoke-WtGit status --porcelain
if ($Force -and -not $st.Out) {
    # 端到端測試用：資料沒變時 -Force 只會讓 python 重寫一模一樣的檔案（連 updated 日期都可能跟已提交的同一天），沒有差異可以 commit。
    # 這裡把 updated 改成帶時間的標記，讓測試分支真的有東西可推。只有手動加 -Force 才會發生，排程不會
    $jp = Join-Path $wt $jsonRel
    $txt = [System.IO.File]::ReadAllText($jp, [System.Text.Encoding]::UTF8)
    $txt = [regex]::Replace($txt, '"updated":"[^"]*"', ('"updated":"' + (Get-Date -Format 'yyyy-MM-ddTHH:mm:ss') + '"'), 1)
    [System.IO.File]::WriteAllText($jp, $txt, [System.Text.UTF8Encoding]::new($false))
    Log "  -Force：updated 欄位改成帶時間的標記（測試用）"
    $st = Invoke-WtGit status --porcelain
}
if (-not $st.Out) {
    Log "[OK] 沒有新資料，不動"
    $c = Clear-Alert -Key $alertKey -Subject "航空統計自動更新已恢復" -Body "排程跑通了（目前沒有新資料要更新）。"
    if ($c) { Log "  通知：$c" }
    Remove-Item $lockFile -ErrorAction SilentlyContinue
    exit 0
}

# 3. 安全檢查：只准動這一個檔案
# porcelain 每行是「狀態 路徑」；Invoke-Native 會把整段輸出 Trim，第一行開頭的空白會不見，所以不能用固定位移切，改成略過狀態欄位
$changed = @($st.Out -split "`n" | ForEach-Object { ($_ -replace '^\s*\S+\s+', '').Trim().Trim('"') } | Where-Object { $_ })
if ($changed.Count -ne 1 -or $changed[0] -ne $jsonRel) {
    Invoke-WtGit checkout -- . | Out-Null
    Fail "變動的檔案不是預期的（只該有 $jsonRel）" ($changed -join "`n")
}
Log "  有新資料：$jsonRel 變動，開始驗證"

# 4. 單元測試（資料完整性：月份連續、各機場加總＝當月總計…）。worktree 在正式站資料夾底下，node_modules 往上層找得到
$vitest = Join-Path $repo "node_modules\vitest\vitest.mjs"
$r = Invoke-Native -File "node" -Arguments @($vitest, "run", "src/lib/travel/aviation-stats.test.ts")
if ($r.Code -ne 0) {
    Invoke-WtGit checkout -- . | Out-Null
    Fail "單元測試沒過（新資料不合理，沒有 commit）" $r.Out
}
Log "  單元測試通過"

# 5. commit（訊息從資料檔讀；用檔案傳，避開命令列的中文編碼問題）
$j = Get-Content -Raw -Encoding UTF8 (Join-Path $wt $jsonRel) | ConvertFrom-Json
$msg = "data(aviation): 台日航空旅客統計更新（JNTO 到 $($j.jnto.through)、民航局 $($j.caa.period)）`n`n由排程工作 kbs0830_AviationStats 自動產生（scripts/aviation-stats-update.ps1）：build-aviation-stats.py 抓到新資料、資料完整性單元測試通過。"
$msgFile = Join-Path $env:TEMP "aviation-update-msg.txt"
[System.IO.File]::WriteAllText($msgFile, $msg, [System.Text.UTF8Encoding]::new($false))
Invoke-WtGit add -- $jsonRel | Out-Null
$r = Invoke-WtGit commit -q -F $msgFile
Remove-Item $msgFile -ErrorAction SilentlyContinue
if ($r.Code -ne 0) { Fail "git commit（pre-commit 沒過？）" $r.Out }
Log "  已 commit：$((Invoke-WtGit log --oneline -1).Out)"

# 6. 推上去（被擋＝這段時間 main 有人推了：rebase 到最新再推一次）
if ($NoPush) {
    Log "[OK] -NoPush：停在 commit，不推"
} else {
    $refspec = if ($PushRef -like "refs/*") { "HEAD:$PushRef" } else { "HEAD:refs/heads/$PushRef" }
    $r = Invoke-WtGit push origin $refspec
    if ($r.Code -ne 0) {
        Log "  push 被擋，rebase 後再試一次：$($r.Out)"
        Invoke-WtGit fetch origin main --quiet | Out-Null
        $rb = Invoke-WtGit rebase origin/main
        if ($rb.Code -ne 0) { Invoke-WtGit rebase --abort | Out-Null; Fail "rebase 到最新 origin/main" $rb.Out }
        $r = Invoke-WtGit push origin $refspec
        if ($r.Code -ne 0) { Fail "git push" $r.Out }
    }
    Log "[OK] 已推到 origin/$PushRef：$((Invoke-WtGit log --oneline -1).Out)"
}
$c = Clear-Alert -Key $alertKey -Subject "航空統計自動更新已恢復" -Body "排程跑通了，資料已更新。"
if ($c) { Log "  通知：$c" }
Remove-Item $lockFile -ErrorAction SilentlyContinue
exit 0
