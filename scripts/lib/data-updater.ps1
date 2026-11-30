# 「資料自動更新」排程腳本的共用部分（2026-11-30，桌機限定）：aviation-stats-update.ps1、accident-stats-update.ps1 用 `. lib\data-updater.ps1` 引入。
#
# 做的事（兩支腳本一模一樣的部分）：專屬 worktree <repo>\.data-updater 對齊最新的 origin/main、一次只跑一個（共用同一把鎖，
#   因為兩支腳本共用同一個 worktree）、跑原生指令、失敗寄信（Send-Alert，24 小時冷卻）、commit、推到 origin（被擋就 rebase 重推一次）。
# 各腳本自己決定的：跑哪個 python 腳本、哪些檔案變動才算合理、跑哪個單元測試、commit 訊息。
#
# ⚠️ 函式不能叫 Git：PowerShell 的指令名稱不分大小寫、函式優先於外部程式，會把 `& git` 也攔走（無限遞迴，2026-11-30 踩到）。
# ⚠️ 有中文，要存 UTF-8 with BOM（桌機排程用 Windows PowerShell 5.1）。

. (Join-Path $PSScriptRoot "logger.ps1")
. (Join-Path $PSScriptRoot "notify.ps1")

function Initialize-Updater {
    param(
        [Parameter(Mandatory)][string]$Repo,
        [Parameter(Mandatory)][string]$LogName,    # logs\ 底下的檔名
        [Parameter(Mandatory)][string]$AlertKey,   # Send-Alert 的 key（同一個問題 24 小時只寄一次）
        [Parameter(Mandatory)][string]$Label,      # 通知信裡的名稱，例：航空統計
        [Parameter(Mandatory)][string]$TaskName,   # 排程工作名稱
        [Parameter(Mandatory)][string]$ScriptRel   # 重跑指令用的腳本相對路徑
    )
    $script:UpRepo = $Repo
    $script:UpWt = Join-Path $Repo ".data-updater"
    $script:UpLog = Join-Path $Repo "logs\$LogName"
    $script:UpLogRel = "logs\$LogName"
    $script:UpLock = Join-Path $Repo "data\alerts\data-updater.lock"
    $script:UpKey = $AlertKey
    $script:UpLabel = $Label
    $script:UpTask = $TaskName
    $script:UpScript = $ScriptRel
    $env:PYTHONUTF8 = "1"
    $env:GIT_TERMINAL_PROMPT = "0"   # 沒有人可以回答密碼提示；認證失敗就直接失敗
}

function Log($msg) { Write-TimestampedLog -LogFile $script:UpLog -Message $msg }

# 跑原生指令，回傳 @{ Code; Out }。不用 try/catch 包 $ErrorActionPreference：2>&1 之後 stderr 變成字串，不會觸發錯誤
function Invoke-Native {
    param([string]$File, [string[]]$Arguments, [string]$WorkDir = $script:UpWt)
    Push-Location $WorkDir
    $global:LASTEXITCODE = 0   # 原生指令沒跑起來時不要沿用上一個指令的結果
    try {
        $lines = & $File @Arguments 2>&1 | ForEach-Object { "$_" }
        $code = $LASTEXITCODE
    } finally { Pop-Location }
    return @{ Code = $code; Out = (($lines | Out-String).Trim()) }
}
function Invoke-WtGit { param([Parameter(ValueFromRemainingArguments)] [string[]]$GitArgs) return (Invoke-Native -File "git" -Arguments (@("-C", $script:UpWt) + $GitArgs) -WorkDir $script:UpRepo) }

function Fail($what, $detail) {
    $tail = if ($detail) { (($detail -split "`n") | Select-Object -Last 15) -join "`n" } else { "" }
    Log "[FAIL] $what`n$tail"
    $r = Send-Alert -Key $script:UpKey -Subject "$($script:UpLabel)自動更新失敗：$what" -CooldownMinutes 1440 -Body "排程 $($script:UpTask) 失敗，資料沒有更新（也沒有推上去）。`n`n步驟：$what`n`n$tail`n`nlog：$($script:UpLogRel)`n重跑：powershell -File $($script:UpScript)"
    Log "  通知：$r"
    Remove-Item $script:UpLock -ErrorAction SilentlyContinue
    exit 1
}

# 一次只跑一個（手動跑跟排程撞在一起、上一次卡住、或另一支更新腳本還在用同一個 worktree）。卡超過 stale 分鐘就不管它
function Enter-UpdaterLock {
    param([int]$StaleMinutes = 60)
    New-Item -ItemType Directory -Force -Path (Split-Path $script:UpLock) | Out-Null
    if ((Test-Path $script:UpLock) -and (Get-Item $script:UpLock).LastWriteTime -gt (Get-Date).AddMinutes(-$StaleMinutes)) {
        Log "[SKIP] 另一個資料更新還在跑（$script:UpLock，$StaleMinutes 分鐘內）"
        exit 0
    }
    Set-Content -Path $script:UpLock -Value (Get-Date -Format o)
}

# 正常結束：寄「已恢復」（只有之前失敗過才會真的寄）、放掉鎖
function Exit-Updater {
    param([string]$Body)
    $c = Clear-Alert -Key $script:UpKey -Subject "$($script:UpLabel)自動更新已恢復" -Body $Body
    if ($c) { Log "  通知：$c" }
    Remove-Item $script:UpLock -ErrorAction SilentlyContinue
    exit 0
}

# 專屬 worktree 對齊最新的 origin/main（沒有就建立）
function Sync-UpdaterWorktree {
    $r = Invoke-Native -File "git" -Arguments @("-C", $script:UpRepo, "fetch", "origin", "main", "--quiet") -WorkDir $script:UpRepo
    if ($r.Code -ne 0) { Fail "git fetch" $r.Out }
    if (-not (Test-Path (Join-Path $script:UpWt ".git"))) {
        Invoke-Native -File "git" -Arguments @("-C", $script:UpRepo, "worktree", "prune") -WorkDir $script:UpRepo | Out-Null
        $r = Invoke-Native -File "git" -Arguments @("-C", $script:UpRepo, "worktree", "add", "--detach", $script:UpWt, "origin/main") -WorkDir $script:UpRepo
        if ($r.Code -ne 0) { Fail "建立 .data-updater worktree" $r.Out }
    } else {
        $r = Invoke-WtGit reset --hard origin/main --quiet
        if ($r.Code -ne 0) { Fail "worktree 對齊 origin/main" $r.Out }
        Invoke-WtGit clean -fdq | Out-Null
    }
}

function Get-UpdaterPython {
    $py = (Get-Command python3 -ErrorAction SilentlyContinue).Source
    if (-not $py) { $py = Join-Path $env:LOCALAPPDATA "Python\bin\python3.exe" }
    if (-not (Test-Path $py)) { Fail "找不到 python3" "已找過 PATH 與 $py" }
    return $py
}

# worktree 裡有變動的檔案路徑（git status --porcelain）。
# porcelain 每行是「狀態 路徑」；Invoke-Native 會把整段輸出 Trim，第一行開頭的空白會不見，所以不能用固定位移切，改成略過狀態欄位
function Get-ChangedPaths {
    $st = Invoke-WtGit status --porcelain
    # ⚠️ 呼叫端一定要寫 $changed = @(Get-ChangedPaths)：函式回傳時陣列會被拆開，只有一個檔案就變成字串，$changed[0] 變成第一個字元。
    # 不要在這裡改成 `return ,@(...)`：再配上呼叫端的 @() 會變成「陣列包陣列」，沒有變動時 Count 也是 1（2026-11-30 端到端測試兩個都踩到）
    return @($st.Out -split "`n" | ForEach-Object { ($_ -replace '^\s*\S+\s+', '').Trim().Trim('"') } | Where-Object { $_ })
}

# commit 指定的檔案（訊息用檔案傳，避開命令列的中文編碼問題）
function Save-UpdaterCommit {
    param([string[]]$Files, [string]$Message)
    $msgFile = Join-Path $env:TEMP "data-updater-msg.txt"
    [System.IO.File]::WriteAllText($msgFile, $Message, [System.Text.UTF8Encoding]::new($false))
    # 不能寫 `add -- @Files`：PowerShell 在 `--` 之後不展開陣列，git 會收到字面的「@Files」，add 失敗、commit 時才發現工作區是乾淨的（2026-11-30 端到端測試踩到）
    $a = Invoke-Native -File "git" -Arguments (@("-C", $script:UpWt, "add", "--") + $Files) -WorkDir $script:UpRepo
    if ($a.Code -ne 0) { Fail "git add" $a.Out }
    $r = Invoke-WtGit commit -q -F $msgFile
    Remove-Item $msgFile -ErrorAction SilentlyContinue
    if ($r.Code -ne 0) { Fail "git commit（pre-commit 沒過？）" $r.Out }
    Log "  已 commit：$((Invoke-WtGit log --oneline -1).Out)"
}

# 推上去（被擋＝這段時間 main 有人推了：rebase 到最新再推一次）
function Push-Updater {
    param([string]$PushRef = "main", [switch]$NoPush)
    if ($NoPush) { Log "[OK] -NoPush：停在 commit，不推"; return }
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
