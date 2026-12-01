# 預覽站部署（TODO U3，2026-11-30）：把指定的版本 build 到乾淨副本 .preview，換上預覽站（port 3300、preview.kbs0830.com，只有站長進得去）。
#
#   powershell -File scripts\preview-deploy.ps1                 預設：origin/preview 分支（沒有就用 origin/main）
#   powershell -File scripts\preview-deploy.ps1 -Ref origin/xxx  指定分支或 commit
#
# 怎麼把「還沒進 main 的改動」放上預覽站：在自己的 worktree commit 好，`git push -f origin HEAD:preview`——
# .github/workflows/preview.yml 會在 push 到 preview 分支時呼叫這支。正式站（main）完全不受影響。
#
# 零停機（2026-12-01，跟正式站 deploy.ps1 同一套）：兩個槽 .preview\.next-preview-a／-b 輪流用，build 到沒在線上的那槽，
# 再叫預覽站的前門（scripts\server.js，前門狀態檔在 data-preview\frontdoor.json）`frontdoor-ctl.js activate`：
# 新版在旁邊開好、健檢（首頁＋chunk）過了、預熱完才切過去，舊版留著 → 這裡再從外面（port 3300）健檢一次 → 過了 commit（舊版等手上的請求跑完再關），
# 沒過 rollback（瞬間切回還開著的舊版）。上線的槽記在 data-preview\next-dist-dir.txt（preview-server.js 開機時讀）。
# 前門不在（排程工作沒在跑、data-preview\frontdoor.disabled、前門剛好掛了）→ 退回以前的「停排程 → 換槽 → 再啟動」（會停幾秒），健檢沒過一樣指回舊槽再重啟。
# 排程工作 kbs0830_Preview 還沒建（scripts\setup-preview.ps1，要管理員）時只 build、改指標檔，不重啟。
#
# 跟正式站部署的差別：build 用低 CPU 優先順序、正在部署就先等（不跟正式部署搶 CPU，2026-11-29 的教訓）、資料在 data-preview、
# 不清 Cloudflare 快取（預覽站不快取）、不寄信。
#
# 測試用參數（模擬預覽站，不碰 3300 跟正式的 data-preview）：-Port 不是 3300 時**不碰排程工作**；-DataDir／-LogsDir 跟
# `PREVIEW_PORT／PREVIEW_DATA_DIR／PREVIEW_LOGS_DIR=… node scripts\preview-server.js` 用同一組；-TestRollback 切過去之後故意當成健檢沒過。
# 不能用 ??、?.、三元運算子（PS 5.1）。

param(
    [string]$Ref = "",
    [int]$Port = 3300,
    [string]$DataDir = "",
    [string]$LogsDir = "",
    [switch]$TestRollback
)

[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$repo = Split-Path -Parent $PSScriptRoot
$logFile = Join-Path $repo "logs\preview-deploy.log"
$preview = Join-Path $repo ".preview"
$taskName = "kbs0830_Preview"
if (-not $DataDir) { $DataDir = Join-Path $repo "data-preview" }
if (-not $LogsDir) { $LogsDir = Join-Path $repo "logs-preview" }
$frontDoorCtl = Join-Path $PSScriptRoot "frontdoor-ctl.js"
$pointerFile = Join-Path $DataDir "next-dist-dir.txt"
$legacySlot = ".preview/.next-preview"
. (Join-Path $PSScriptRoot "lib\logger.ps1")
function Log($msg) { Write-TimestampedLog -LogFile $logFile -Message $msg }

# frontdoor-ctl.js 的結束代碼：0 成功、1 前門說失敗、2 連不上／逾時、3 沒有前門。輸出寫進 log；-Quiet 時不寫（只是查狀態）
function Invoke-FrontDoor([string[]]$CtlArgs, [switch]$Quiet) {
    if (-not (Test-Path $frontDoorCtl)) { return @{ Code = 3; Out = "" } }
    $out = & node $frontDoorCtl @CtlArgs --data $DataDir 2>&1
    $code = $LASTEXITCODE
    if (-not $Quiet) { $out | ForEach-Object { Log "  frontdoor $($CtlArgs[0])：$_" } }
    return @{ Code = $code; Out = ($out -join "") }
}

function Set-Pointer([string]$slot) {
    New-Item -ItemType Directory -Path $DataDir -Force | Out-Null
    Set-Content -Path $pointerFile -Value $slot -NoNewline -Encoding ascii
}

# 從外面（前門的 port）健檢：首頁 200，而且首頁引用的第一個 JS chunk 也 200（跟前門切換前、verify-deploy.ps1 同一套判斷）。
# UA 用 kbs0830- 開頭：本機自己人的工具，成功的請求不寫進 server.log
function Test-PreviewHealth([int]$MaxSeconds = 30) {
    $until = (Get-Date).AddSeconds($MaxSeconds)
    $why = "沒有回應"
    while ((Get-Date) -lt $until) {
        try {
            $page = Invoke-WebRequest "http://127.0.0.1:$Port/" -UseBasicParsing -TimeoutSec 20 -UserAgent "kbs0830-healthcheck"
            $m = [regex]::Match([string]$page.Content, '/_next/static/[^"''\s)]+?\.js')
            if ($page.StatusCode -ne 200) {
                $why = "首頁 HTTP $($page.StatusCode)"
            } elseif (-not $m.Success) {
                $why = "首頁 HTML 裡找不到 /_next/static 的 JS"
            } else {
                $js = Invoke-WebRequest "http://127.0.0.1:$Port$($m.Value)" -UseBasicParsing -TimeoutSec 20 -UserAgent "kbs0830-healthcheck"
                if ($js.StatusCode -eq 200) {
                    Log "健檢：首頁 200、$($m.Value) 200"
                    return $true
                }
                $why = "$($m.Value) HTTP $($js.StatusCode)"
            }
        } catch {
            $why = $_.Exception.Message
        }
        Start-Sleep -Seconds 2
    }
    Log "[WARN] 健檢沒過（$MaxSeconds 秒內）：$why"
    return $false
}

# 舊做法：停排程 → 改指標檔 → 再啟動（前門不在時用）。回傳 $false＝沒有排程工作可以重啟（測試 port、或 setup-preview.ps1 還沒跑）
function Restart-Preview([string]$slot) {
    Set-Pointer $slot
    $task = $null
    if ($Port -eq 3300) { $task = Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue }
    if (-not $task) {
        if ($Port -eq 3300) {
            Log "[INFO] 排程工作 $taskName 還沒建（要用管理員視窗跑 scripts\setup-preview.ps1）：指標檔改成 $slot，但沒有重啟"
        } else {
            Log "[INFO] 測試 port $Port：不碰排程工作，指標檔改成 $slot（要自己重開測試用的 preview-server.js）"
        }
        return $false
    }
    Stop-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 2
    Start-ScheduledTask -TaskName $taskName
    Log "已重啟 $taskName（$slot）"
    return $true
}

Set-Location $repo
try {
    # 正在部署就先等（最多 15 分鐘）：不跟正式站的 build 搶 CPU。往上層找：在 .claude\worktrees\<名字> 裡測試時，部署鎖在正式站資料夾
    $until = (Get-Date).AddMinutes(15)
    while ((Get-Date) -lt $until) {
        $lock = $null
        for ($d = $repo; $d -and -not $lock; $d = Split-Path -Parent $d) {
            $c = Join-Path $d "data\deploying.lock"
            if ((Test-Path $c) -and (Get-Item $c).LastWriteTime -gt (Get-Date).AddMinutes(-30)) { $lock = $c }
        }
        if (-not $lock) { break }
        Log "正式站正在部署（$lock），等一下…"
        Start-Sleep -Seconds 15
    }

    git fetch origin 2>&1 | ForEach-Object { Log "  $_" }
    if (-not $Ref) {
        git rev-parse --verify --quiet origin/preview 2>$null | Out-Null
        $Ref = if ($LASTEXITCODE -eq 0) { "origin/preview" } else { "origin/main" }
    }
    Log "===== 預覽站部署：$Ref（port $Port）====="

    # 現在上線的是哪一槽：前門在跑就問前門（最準），不然看指標檔；只認 .preview/.next-preview、-a、-b
    $activeSlot = $legacySlot
    if (Test-Path $pointerFile) { $activeSlot = (Get-Content $pointerFile -Raw).Trim().Replace("\", "/") }
    $st = Invoke-FrontDoor @("status") -Quiet
    $frontDoor = $null
    if ($st.Code -eq 0) {
        try { $frontDoor = $st.Out | ConvertFrom-Json } catch { }
    }
    if ($frontDoor -and $frontDoor.active -and $frontDoor.active.slot) {
        $activeSlot = ([string]$frontDoor.active.slot).Replace("\", "/")
        # 上一次部署沒 commit 的舊版（最多留 15 分鐘）可能就在這次要 build 的槽：先關掉
        if ($frontDoor.previous) {
            Log "前門還留著上一次的舊版 $($frontDoor.previous.slot)，先 commit 關掉"
            Invoke-FrontDoor @("commit") | Out-Null
        }
    }
    if ($activeSlot -notmatch '^\.preview/\.next-preview(-[ab])?$') {
        Log "[WARN] 上線的槽「$activeSlot」不是預覽站的格式，當作 $legacySlot"
        $activeSlot = $legacySlot
    }
    $targetName = if ($activeSlot -eq ".preview/.next-preview-a") { ".next-preview-b" } else { ".next-preview-a" }
    $targetSlot = ".preview/$targetName"
    $targetPath = Join-Path $preview $targetName
    Log "上線中 $activeSlot → 這次 build 到 $targetSlot"

    if (-not (Test-Path (Join-Path $preview ".git"))) {
        git worktree prune
        git worktree add --detach $preview $Ref 2>&1 | ForEach-Object { Log "  $_" }
    } else {
        git -C $preview checkout -f --detach $Ref 2>&1 | ForEach-Object { Log "  $_" }
    }
    if ($LASTEXITCODE -ne 0) { throw "checkout $Ref 失敗" }
    Log "build 的是 $((git -C $preview log --oneline -1) -join '')"

    # 2026-12-01 以前的單槽 .next-preview：已經換到 -a／-b、前門也沒在用它了就清掉（每槽連快取好幾百 MB）
    $legacyPath = Join-Path $repo $legacySlot
    $legacyInUse = $false
    if ($frontDoor) {
        $used = @($frontDoor.active, $frontDoor.previous) + @($frontDoor.retiring) | Where-Object { $_ -and $_.slot } | ForEach-Object { ([string]$_.slot).Replace("\", "/") }
        $legacyInUse = @($used) -contains $legacySlot
    }
    if ($activeSlot -ne $legacySlot -and -not $legacyInUse -and (Test-Path $legacyPath)) {
        try { Remove-Item $legacyPath -Recurse -Force -ErrorAction Stop; Log "清掉舊的單槽 $legacySlot" } catch { Log "[WARN] 清不掉 $legacySlot：$($_.Exception.Message)" }
    }

    # node_modules：預覽站跟正式站用同一份（往上層找）；PR 改了套件的版本不在這裡處理
    Copy-Item (Join-Path $preview "tsconfig.json") (Join-Path $preview "tsconfig.deploy.json") -Force
    $env:NEXT_DIST_DIR = $targetName
    $env:DATA_DIR = $DataDir
    $env:LOGS_DIR = $LogsDir
    $env:BLOG_DRAFTS_DIR = Join-Path $repo "content\drafts"
    New-Item -ItemType Directory -Path $env:DATA_DIR, $env:LOGS_DIR -Force | Out-Null
    # 低於正常的 CPU 優先順序（子程序會繼承）：正式站的 server 跟部署優先
    try { (Get-Process -Id $PID).PriorityClass = "BelowNormal" } catch { }
    Set-Location $preview
    Log "next build → .preview\$targetName"
    # next 的位置：往上層找 node_modules（在 .claude\worktrees\<名字> 裡手動測試時，node_modules 在正式站資料夾）
    $nextBin = $null
    for ($d = $repo; $d -and -not $nextBin; $d = Split-Path -Parent $d) {
        $c = Join-Path $d "node_modules\next\dist\bin\next"
        if (Test-Path $c) { $nextBin = $c }
    }
    if (-not $nextBin) { throw "找不到 node_modules\next（要在有裝套件的資料夾裡）" }
    node $nextBin build 2>&1 | ForEach-Object { Log "  $_" }
    $buildExit = $LASTEXITCODE
    # 失敗而且這一槽有留快取 → 快取可能壞了（正式站 2026-11-29 連續失敗 9 次的教訓），整槽清掉從頭再 build 一次
    if ($buildExit -ne 0 -and (Test-Path (Join-Path $targetPath "cache"))) {
        Log "[WARN] build 失敗（exit $buildExit），清掉 $targetSlot 的快取，從頭再 build 一次"
        Remove-Item $targetPath -Recurse -Force
        node $nextBin build 2>&1 | ForEach-Object { Log "  $_" }
        $buildExit = $LASTEXITCODE
    }
    Remove-Item Env:NEXT_DIST_DIR, Env:DATA_DIR, Env:LOGS_DIR, Env:BLOG_DRAFTS_DIR -ErrorAction SilentlyContinue
    Set-Location $repo
    if ($buildExit -ne 0) { throw "build 失敗（exit $buildExit），預覽站維持原樣（$activeSlot）" }

    Log "切換 $activeSlot → $targetSlot"
    $act = Invoke-FrontDoor @("activate", $targetSlot)
    if ($act.Code -eq 1) {
        # 新版自己的健檢沒過：根本沒切過去，線上一直是舊版
        throw "前門 activate $targetSlot 失敗（新版沒通過切換前的健檢，線上沒動、還是 $activeSlot）"
    }

    if ($act.Code -eq 0) {
        Set-Pointer $targetSlot
        Log "前門已切到 $targetSlot（沒有停站；舊版還開著，等健檢結果決定 commit 或 rollback）"
        $healthy = Test-PreviewHealth
        if ($TestRollback) { Log "[TEST] -TestRollback：當作健檢沒過"; $healthy = $false }
        if (-not $healthy) {
            Log "[ROLLBACK] 健檢沒過，切回 $activeSlot"
            if ((Invoke-FrontDoor @("rollback")).Code -eq 0) {
                Set-Pointer $activeSlot
                Log "前門已切回 $activeSlot（沒有停站）"
            } else {
                Restart-Preview $activeSlot | Out-Null
            }
            $back = Test-PreviewHealth
            if ($back) { $result = "已自動退回 $activeSlot，預覽站正常" } else { $result = "退回 $activeSlot 之後健檢還是沒過，看 logs-preview\server.log" }
            throw "新版健檢沒過，$result"
        }
        # 舊版等手上的請求跑完（最多 60 秒）再關；commit 失敗也沒關係，前門 15 分鐘後自己 commit
        if ((Invoke-FrontDoor @("commit")).Code -ne 0) { Log "[WARN] 前門 commit 失敗，舊版 15 分鐘後會自動關" }
        Log "預覽站已更新（零停機）：http://localhost:$Port/ → $targetSlot"
        exit 0
    }

    Log "前門不能用（frontdoor-ctl exit $($act.Code)），改用重啟換槽（會停幾秒）"
    if (-not (Restart-Preview $targetSlot)) { exit 0 }
    if (Test-PreviewHealth 60) {
        Log "預覽站已重啟：http://localhost:$Port/ → $targetSlot"
        exit 0
    }
    if (Test-Path (Join-Path $repo $activeSlot)) {
        Log "[ROLLBACK] 重啟後健檢沒過，指回 $activeSlot 再重啟"
        Restart-Preview $activeSlot | Out-Null
        if (Test-PreviewHealth 60) { $result = "已自動退回 $activeSlot，預覽站正常" } else { $result = "退回 $activeSlot 之後健檢還是沒過，看 logs-preview\server.log" }
        throw "新版健檢沒過，$result"
    }
    throw "重啟後健檢沒過，也沒有舊槽可以退回（看 logs-preview\server.log）"
} catch {
    Log "[FAILED] $($_.Exception.Message)"
    exit 1
}
