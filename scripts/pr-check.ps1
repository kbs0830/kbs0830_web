# Renovate PR 自動試跑（TODO C9，2026-11-29）：PR 開出來就在桌機上「裝套件 → 型別檢查 → 單元測試 → next build」，
# 全過才算綠（Renovate 才會自動合併 patch 更新）。結果寫 logs\pr-check.log，並留一份摘要在 $env:PR_CHECK_SUMMARY 指的檔案（workflow 拿去留言）。
#
# 為什麼不直接在正式站資料夾做：PR 的 lockfile 跟正式站不同，試跑要裝「PR 那一版」的套件才有意義，
# 所以用自己的 git worktree（.pr-check\，gitignore），自己一份 node_modules（pnpm 的 store 是 hardlink，不佔太多空間），build 到 .pr-check\.next-pr。
# 不碰 .next-a／.next-b、不停站、不動 3000／3100／3200 埠。build 讀的是 data 的複本（不含 admin.db），不是正式站的檔案。
# 只在 workflow 確認「PR 來自這個 repo 自己的 renovate/ 分支」才會呼叫（fork 的 PR 不會跑，避免外人程式碼在這台桌機執行）。
#
# 手動試：powershell -File scripts\pr-check.ps1 -Ref origin/main
param(
    [Parameter(Mandatory)] [string]$Ref,   # commit sha、分支或 origin/xxx
    [string]$Pr = ""                       # PR 編號（有的話先 fetch pull/<n>/head）
)

[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
# 原生指令（git、node）的 stderr 在 PS 5.1 會變成錯誤紀錄，不能設 Stop；失敗一律靠 $LASTEXITCODE 判斷
$ErrorActionPreference = "Continue"

$repo = Split-Path -Parent $PSScriptRoot
$dir = Join-Path $repo ".pr-check"
$logFile = Join-Path $repo "logs\pr-check.log"
. (Join-Path $PSScriptRoot "lib\logger.ps1")
function Log($msg) { Write-TimestampedLog -LogFile $logFile -Message $msg }

$steps = New-Object System.Collections.Generic.List[string]
$failed = $false
$started = Get-Date

function Step($name, [scriptblock]$body) {
    if ($script:failed) { $script:steps.Add("⏭️ $name（前面失敗，沒跑）"); return }
    $t = Get-Date
    Log "=== $name ==="
    try {
        & $body
        if ($LASTEXITCODE -ne 0) { throw "exit $LASTEXITCODE" }
        $script:steps.Add("✅ $name（$([int]((Get-Date) - $t).TotalSeconds) 秒）")
    } catch {
        $script:failed = $true
        $script:steps.Add("❌ $name：$($_.Exception.Message)")
        Log "[FAILED] $name：$($_.Exception.Message)"
    }
}
try {
    Set-Location $repo
    if ($Pr) { git fetch origin "pull/$Pr/head" 2>&1 | ForEach-Object { Log "  $_" } } else { git fetch origin 2>&1 | ForEach-Object { Log "  $_" } }
    git worktree prune
    if (-not (Test-Path (Join-Path $dir ".git"))) {
        git worktree add --detach $dir $Ref 2>&1 | ForEach-Object { Log "  $_" }
    } else {
        git -C $dir checkout -f --detach $Ref 2>&1 | ForEach-Object { Log "  $_" }
    }
    if ($LASTEXITCODE -ne 0) { throw "git checkout $Ref 失敗" }
    git -C $dir clean -fdq -e node_modules -e .next-pr
    Log "試跑的是 $((git -C $dir log --oneline -1) -join '')"
    Set-Location $dir

    # bin\pnpm.mjs：pnpm 11 跟 12 都有；pnpm.cjs 只有 11 有（2026-11-29，見 deploy.ps1）
    $pnpmEntry = @("bin\pnpm.mjs", "bin\pnpm.cjs") | ForEach-Object { Join-Path $env:APPDATA "npm\node_modules\pnpm\$_" } |
        Where-Object { Test-Path $_ } | Select-Object -First 1
    Step "pnpm install --frozen-lockfile" {
        if ($pnpmEntry) { node $pnpmEntry install --frozen-lockfile 2>&1 | ForEach-Object { Log "  $_" } }
        else { pnpm install --frozen-lockfile 2>&1 | ForEach-Object { Log "  $_" } }
    }
    Step "單元測試（vitest）" { node (Join-Path $dir "node_modules\vitest\vitest.mjs") run --testTimeout 30000 2>&1 | ForEach-Object { Log "  $_" } }
    Step "next build" {
        # build 讀的資料用「複本」，不指向正式站的 data／logs：PR 的程式碼在 build 時能碰到的只有這份複本（資安檢查建議，2026-11-29）。admin.db（待辦、登入紀錄）不複製
        $dataCopy = Join-Path $dir ".pr-data"
        $logsCopy = Join-Path $dir ".pr-logs"
        Remove-Item $dataCopy, $logsCopy -Recurse -Force -ErrorAction SilentlyContinue
        New-Item -ItemType Directory -Path $dataCopy, $logsCopy -Force | Out-Null
        Get-ChildItem (Join-Path $repo "data") -File | Where-Object { $_.Name -notlike "admin.db*" -and $_.Name -notlike "*.bak*" } | Copy-Item -Destination $dataCopy
        # tsconfig.deploy.json 每次重抄（跟 deploy.ps1、test-server.js、preview-deploy.ps1 一樣）：.pr-check 是長住的 worktree，
        # next.config.ts 只在「沒有」時才補，舊副本會一直留著。2026-12-09 模組化加了 @scripts/* 別名，11/29 的舊副本沒有 → build 69 個 Can't resolve
        Copy-Item (Join-Path $dir "tsconfig.json") (Join-Path $dir "tsconfig.deploy.json") -Force
        $env:NEXT_DIST_DIR = ".next-pr"
        $env:DATA_DIR = $dataCopy
        $env:LOGS_DIR = $logsCopy
        $env:BLOG_DRAFTS_DIR = Join-Path $repo "content\drafts"
        try { node (Join-Path $dir "node_modules\next\dist\bin\next") build 2>&1 | ForEach-Object { Log "  $_" } }
        finally { Remove-Item Env:NEXT_DIST_DIR, Env:DATA_DIR, Env:LOGS_DIR, Env:BLOG_DRAFTS_DIR -ErrorAction SilentlyContinue }
    }
    # 型別檢查放在 build 之後（跟 deploy.ps1 一樣）：typedRoutes 的 Route 型別在 .next-pr\types，要 build 才會更新。
    # 放在 build 前會讀到上一次 build 留下的舊路由型別（2026-12-08：PR 分支 rebase 到新 main 後 tsc 全是 TS2322「不是 Route」，而且 tsc 失敗就不 build、型別永遠不更新，卡死）
    Step "型別檢查（tsc --noEmit）" {
        # TypeScript 7 裝成 @typescript/native（typescript 是給 typescript-eslint 用的 TS 6 別名，2026-11-29）；PR 還是舊配置就退回 typescript\bin\tsc
        $tsc = Join-Path $dir "node_modules\@typescript\native\bin\tsc"
        if (-not (Test-Path $tsc)) { $tsc = Join-Path $dir "node_modules\typescript\bin\tsc" }
        node $tsc --noEmit 2>&1 | ForEach-Object { Log "  $_" }
    }
} catch {
    $failed = $true
    $steps.Add("❌ 準備試跑環境失敗：$($_.Exception.Message)")
    Log "[FAILED] $($_.Exception.Message)"
} finally {
    Set-Location $repo
}

$verdict = if ($failed) { "🔴 試跑沒過" } else { "🟢 試跑通過" }
$summary = "$verdict（共 $([int]((Get-Date) - $started).TotalSeconds) 秒）`n`n" + ($steps -join "`n") + "`n`n在桌機的 .pr-check 試跑：裝套件、tsc、vitest、next build；沒跑 E2E（手動觸發）。完整 log：logs\pr-check.log"
Log $summary
if ($env:PR_CHECK_SUMMARY) { [System.IO.File]::WriteAllText($env:PR_CHECK_SUMMARY, $summary, (New-Object System.Text.UTF8Encoding($false))) }
if ($failed) { exit 1 }
