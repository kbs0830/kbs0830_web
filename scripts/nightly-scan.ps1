# 每晚全站掃描（2026-12-02，使用者：「E2E 還能再加速嗎？」）
#
# 為什麼：E2E 整套 9.1 分鐘裡，csp／a11y-sitemap／overflow-320 這三支各自逐頁開整份 sitemap（458 頁），佔了 72% 的工作量。
# 平常合併時它們只掃「抽樣＋這批改到的頁」（e2e/sitemap-scan.ts，改到全域樣式／layout／共用元件會自動全掃），
# 檢查一頁都沒拿掉：每一頁改在這裡、每晚對正式站完整掃一次。
#
# 掛在 watchdog.ps1（每 5 分鐘跑一次、本來就在跑的排程）：`-IfDue` 只在台灣時間 03:00～06:00、今天還沒跑過、
# 沒有部署在跑、正式站有回應時，才在背景開一個隱藏的 PowerShell 跑完整掃描，馬上回傳，不拖慢 watchdog。不用新增排程工作（沒有管理員權限）。
#
# 做什麼：對正式站本機 http://localhost:3000 跑 e2e/csp.spec.ts、e2e/a11y-sitemap.spec.ts、e2e/overflow-320.spec.ts（不設 E2E_SCAN_MODE＝每頁都掃）
# - 自己跟底下的 node／Chromium 都用「低於正常」的 CPU 優先順序，worker 預設 2；夜裡訪客少，正式站 server 本來就是 ABOVE_NORMAL
# - 直接打 3000 沒有 cf-ipcountry：訪客統計、Web Vitals、上線人數都不算；UA 尾巴 kbs0830-e2e，回應時間統計也不算（跟 overflow-check.ps1 同一套）
# - 跑到一半有部署開始（data\deploying.lock）就中止、把今天的「已跑」記號拿掉，下一輪 watchdog 在時間窗內再來一次
# - 結果寫 logs\nightly-scan.log。有頁面出問題寄告警信（key nightly-scan，20 小時內只寄一次，列出頁面跟問題），之後通過補「已恢復」；
#   檢查本身沒跑完（逾時、Playwright 起不來）寄另一封（key nightly-scan-run），不當成頁面問題
#
# 手動跑（先看會不會動）：powershell -NoProfile -ExecutionPolicy Bypass -File scripts\nightly-scan.ps1 -Run [-BaseUrl http://localhost:32xx] [-NoAlert]
#   -Run 直接在這個視窗跑完整掃描、不看時間窗也不寫「今天已跑」記號；-IfDue 是 watchdog 用的（時間窗＋每天一次，然後丟到背景）
param(
    [switch]$IfDue,
    [switch]$Run,
    [switch]$FromWatchdog,
    [string]$BaseUrl = "http://localhost:3000",
    [switch]$NoAlert,
    [int]$Workers = 2,
    [int]$TimeoutMinutes = 90,
    [int]$WindowStartHour = 3,
    [int]$WindowEndHour = 6
)

$ErrorActionPreference = "Continue"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$repo = Split-Path -Parent $PSScriptRoot
# 在 .claude\worktrees\<名字> 裡跑（驗證這支腳本）時，部署鎖、node_modules、data、logs 都在正式站資料夾（上三層）
$main = if ($repo -match '[\\/]\.claude[\\/]worktrees[\\/][^\\/]+$') { (Resolve-Path (Join-Path $repo "..\..\..")).Path } else { $repo }
. (Join-Path $PSScriptRoot "lib\logger.ps1")
. (Join-Path $PSScriptRoot "lib\notify.ps1")
. (Join-Path $PSScriptRoot "lib\deploy-lock.ps1")  # 正在部署＝鎖在、30 分鐘內、deploy.ps1 還活著（孤兒鎖不算，2026-12-13）

$logDir = if ($env:LOGS_DIR) { $env:LOGS_DIR } else { Join-Path $main "logs" }
$dataDir = Join-Path $main "data"
$logFile = Join-Path $logDir "nightly-scan.log"
$stampFile = Join-Path $dataDir "nightly-scan.json"
$deployLock = Join-Path $dataDir "deploying.lock"
function Log($msg) { Write-TimestampedLog -LogFile $logFile -Message $msg }

if (-not $IfDue -and -not $Run) { Write-Host "用法：-IfDue（watchdog 用）或 -Run（手動）；見檔案開頭"; exit 2 }

# ---------- watchdog 呼叫：決定要不要開跑，要的話丟到背景就回傳 ----------
if ($IfDue) {
    try {
        $now = Get-Date
        if ($now.Hour -lt $WindowStartHour -or $now.Hour -ge $WindowEndHour) { exit 0 }
        $today = $now.ToString("yyyy-MM-dd")
        if (Test-Path $stampFile) {
            $stamp = Get-Content $stampFile -Raw -Encoding utf8 | ConvertFrom-Json
            if ($stamp.date -eq $today) { exit 0 }
        }
        if (Test-Deploying -LockPath $deployLock) { exit 0 }
        # 正式站沒回應就不跑（那是 watchdog 要處理的事，不是頁面問題）
        try { $null = Invoke-WebRequest -Uri "$BaseUrl/" -UseBasicParsing -TimeoutSec 10 } catch { exit 0 }
        New-Item -ItemType Directory -Path $dataDir -Force | Out-Null
        (@{ date = $today; startedAt = $now.ToString("o") } | ConvertTo-Json) | Set-Content -Path $stampFile -Encoding utf8
        Log "開始（watchdog 觸發）：每頁都掃，背景執行，$Workers 個 worker"
        $args2 = "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`" -Run -BaseUrl $BaseUrl -Workers $Workers -TimeoutMinutes $TimeoutMinutes -FromWatchdog"
        # RUNNER_TRACKING_ID 清空：不然在 GitHub Actions runner 底下啟動的話，job 結束時會被 runner 一起砍掉（deploy.ps1 的 edge-warm 同樣處理）
        $savedTracking = $env:RUNNER_TRACKING_ID
        $env:RUNNER_TRACKING_ID = ""
        Start-Process -FilePath "powershell" -ArgumentList $args2 -WindowStyle Hidden -WorkingDirectory $repo
        $env:RUNNER_TRACKING_ID = $savedTracking
    } catch { Log "[WARN] 每晚全站掃描沒啟動：$($_.Exception.Message)" }
    exit 0
}

# ---------- 真的跑 ----------
# -FromWatchdog 只給背景那一份用：中止時才需要拿掉「今天已跑」的記號
try { (Get-Process -Id $PID).PriorityClass = "BelowNormal" } catch { }

$label = (git -C $repo log --oneline -1 2>$null) -join ""
# worktree 自己有 node_modules 就用自己的（spec 會 import 到那一份，cli 版本要一致）；沒有才用正式站那份
$nm = if (Test-Path (Join-Path $repo "node_modules\@playwright\test")) { $repo } else { $main }
$cli = Join-Path $nm "node_modules\@playwright\test\cli.js"
$work = Join-Path ([IO.Path]::GetTempPath()) "kbs0830-nightly-scan\$PID"
New-Item -ItemType Directory -Path $work -Force | Out-Null
$stdout = Join-Path $work "out.txt"
$stderr = Join-Path $work "err.txt"
New-Item -ItemType Directory -Path $logDir -Force | Out-Null

try {
    # Playwright 升版後綁新的 Chromium，沒裝就跑不起來；已經裝過幾秒就結束
    cmd /c "node `"$(Join-Path $nm 'node_modules\playwright\cli.js')`" install chromium >nul 2>&1"

    $env:E2E_BASE_URL = $BaseUrl
    $env:FORCE_COLOR = "0"
    Remove-Item Env:E2E_SCAN_MODE -ErrorAction SilentlyContinue
    Remove-Item Env:E2E_SCAN_ROUTES -ErrorAction SilentlyContinue
    $started = Get-Date
    Log "掃描開始：$label（$BaseUrl，每頁都掃，$Workers 個 worker）"
    $nodeArgs = @("`"$cli`"", "test", "e2e/csp.spec.ts", "e2e/a11y-sitemap.spec.ts", "e2e/overflow-320.spec.ts", "--workers", "$Workers", "--reporter=line", "--output", "`"$(Join-Path $work 'results')`"")
    $p = Start-Process -FilePath "node" -ArgumentList $nodeArgs -WorkingDirectory $repo -NoNewWindow -PassThru `
        -RedirectStandardOutput $stdout -RedirectStandardError $stderr
    $null = $p.Handle # 先拿 handle，不然結束後讀不到 ExitCode（PowerShell 5.1 的老問題）

    $stopReason = $null
    $watchDeploy = $BaseUrl -match '^https?://(localhost|127\.0\.0\.1):3000/?$'
    while (-not $p.WaitForExit(5000)) {
        if ($watchDeploy -and (Test-Deploying -LockPath $deployLock)) { $stopReason = "DEPLOY" }
        elseif ((Get-Date) -gt $started.AddMinutes($TimeoutMinutes)) { $stopReason = "TIMEOUT" }
        if ($stopReason) {
            # 只砍自己開的這一棵（Playwright 的 node 跟它的 Chromium），不碰正式站的 node
            taskkill /T /F /PID $p.Id 2>&1 | Out-Null
            break
        }
    }
    $seconds = [int]((Get-Date) - $started).TotalSeconds
    if ($stopReason -eq "DEPLOY") {
        Log "中止（$seconds 秒）：新的部署開始了，記號拿掉，時間窗內下一輪再跑"
        if ($FromWatchdog) { Remove-Item $stampFile -Force -ErrorAction SilentlyContinue }
        exit 0
    }

    $output = @(Get-Content $stdout -Encoding utf8 -ErrorAction SilentlyContinue) + @(Get-Content $stderr -Encoding utf8 -ErrorAction SilentlyContinue)
    # 三支 spec 的失敗訊息都是 expect(problems).toEqual([])：差異裡每個問題一行，+   "/path …",
    $problems = @($output | ForEach-Object { if ($_ -match '^\s*\+\s+"(/.*)",?\s*$') { $Matches[1] -replace '\\"', '"' } })

    if (-not $stopReason -and $p.ExitCode -eq 0) {
        Log "通過（$seconds 秒）：csp、a11y-sitemap、overflow-320 每一頁都沒問題"
        if (-not $NoAlert) {
            $body = "$label`n每晚全站掃描通過：sitemap 每一頁的 CSP、無障礙（淺色＋深色）、320px 橫向溢出都沒問題（$seconds 秒）。"
            foreach ($key in "nightly-scan", "nightly-scan-run") {
                $r = Clear-Alert -Key $key -Subject "每晚全站掃描已恢復正常" -Body $body
                if ($r) { Log "通知：$r" }
            }
        }
        exit 0
    }

    if ($problems.Count -gt 0) {
        Log "有 $($problems.Count) 個問題（$seconds 秒）："
        $problems | Select-Object -First 80 | ForEach-Object { Log "  $_" }
        if (-not $NoAlert) {
            $shown = $problems | Select-Object -First 40
            $body = "版本：$label`n`n" + ($shown -join "`n") + $(if ($problems.Count -gt 40) { "`n…還有 $($problems.Count - 40) 個，完整紀錄在 logs\nightly-scan.log" } else { "" }) + "`n`n" +
                "每行開頭是頁面路徑：CSP（被擋的資源）、無障礙（淺色／深色、規則、節點數）、320px（多出幾 px）。`n" +
                "重現單一頁：node scripts/test-server.js start，再 node scripts/test-server.js e2e --full e2e/csp.spec.ts（或 a11y-sitemap／overflow-320）"
            Log "通知：$(Send-Alert -Key 'nightly-scan' -CooldownMinutes 1200 -Subject "每晚全站掃描有 $($problems.Count) 個問題" -Body $body)"
            $r = Clear-Alert -Key "nightly-scan-run" -Subject "每晚全站掃描又跑得完了" -Body "$label`n檢查本身恢復正常（這次有抓到頁面問題，另一封信有列出來）。"
            if ($r) { Log "通知：$r" }
        }
        exit 1
    }

    $why = if ($stopReason -eq "TIMEOUT") { "超過 $TimeoutMinutes 分鐘還沒跑完" } else { "Playwright exit $($p.ExitCode)" }
    $tail = $output | Where-Object { $_.Trim() } | Select-Object -Last 25
    Log "掃描沒跑完（$why，$seconds 秒）："
    $tail | ForEach-Object { Log "  $_" }
    if (-not $NoAlert) {
        $body = "版本：$label`n原因：$why`n`n這封不代表頁面有問題，是檢查本身沒跑完（正式站沒回應、Playwright 起不來之類）。`n完整紀錄：logs\nightly-scan.log`n`n" + ($tail -join "`n")
        Log "通知：$(Send-Alert -Key 'nightly-scan-run' -CooldownMinutes 1200 -Subject '每晚全站掃描沒跑完' -Body $body)"
    }
    exit 1
}
finally {
    Remove-Item $work -Recurse -Force -ErrorAction SilentlyContinue
}
