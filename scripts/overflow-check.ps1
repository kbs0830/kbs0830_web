# 部署後的 320px 橫向溢出檢查（2026-11-30，使用者：「320px 測試加進 CI 自動跑」→「照這個做法做」）
#
# 為什麼不放進 GitHub Actions：只有一台 self-hosted runner，E2E 卡在部署前後都會讓下一次部署排隊
# （2026-11-29 使用者：「不要跑 E2E 直接部署」）。所以由 deploy.ps1 在「Deploy succeeded」之後丟到背景跑
# （跟 edge-warm.js 一樣），runner 馬上空出來。GitHub 上也不掛 ✓／✗：runner 是 S4U 身分，讀不到 gh 存在認證管理員的 token。
#
# 做什麼：對正式站本機 http://localhost:3000 跑 e2e/overflow-320.spec.ts（sitemap 每一頁 320px 寬都不能左右滑）
# - 先等 90 秒：server.js 開機預熱、edge-warm.js 照 sitemap 打一輪（約 40 秒）跑完再開始，不跟它們搶
# - 自己跟底下的 node／Chromium 都用「低於正常」的 CPU 優先順序（Windows 的子程序會繼承）
# - 跑到一半有新的部署開始（data\deploying.lock）或更新的一輪檢查開始（logs\overflow-check.run）就中止：新的部署完會再檢查一次
# - 直接打 3000 沒有 cf-ipcountry：訪客統計、Web Vitals、上線人數都不算；UA 帶 kbs0830-e2e，回應時間統計也不算；
#   /ask 的 AI 暖機在測試裡擋掉（playwright.config.ts 的 E2E_BASE_URL、spec 的 page.route）
# - 結果寫 logs\overflow-check.log。有頁面溢出就寄告警信（key overflow-320，6 小時內只寄一次），之後檢查通過補一封「已恢復」
# - 檢查本身沒跑完（逾時、Playwright 起不來）寄另一封（key overflow-320-run），不當成版面問題
#
# 手動跑（正式站資料夾）：powershell -NoProfile -ExecutionPolicy Bypass -File scripts\overflow-check.ps1 -NoWait
#   -BaseUrl http://localhost:32xx 對測試站跑（node scripts/test-server.js start 開的）；-NoAlert 不寄信、不清告警
param(
    [string]$Sha = "",
    [string]$BaseUrl = "http://localhost:3000",
    [switch]$NoWait,
    [switch]$NoAlert,
    [int]$TimeoutMinutes = 20
)

# 不用 Stop：node 寫到 stderr 在 PowerShell 5.1 會變成例外，錯誤一律自己看 exit code 處理
$ErrorActionPreference = "Continue"
# git log 的中文 commit 訊息：不設的話 5.1 照 Big5 讀，log 變亂碼（deploy.ps1、watchdog.ps1 也這樣設）
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$repo = Split-Path -Parent $PSScriptRoot
# 在 .claude\worktrees\<名字> 裡跑（驗證這支腳本）時，部署鎖、node_modules 在正式站資料夾（上三層）
$main = if ($repo -match '[\\/]\.claude[\\/]worktrees[\\/][^\\/]+$') { (Resolve-Path (Join-Path $repo "..\..\..")).Path } else { $repo }
. (Join-Path $PSScriptRoot "lib\logger.ps1")
. (Join-Path $PSScriptRoot "lib\notify.ps1")
. (Join-Path $PSScriptRoot "lib\deploy-lock.ps1")  # 正在部署＝鎖在、30 分鐘內、deploy.ps1 還活著（孤兒鎖不算，2026-12-13）

$logDir = if ($env:LOGS_DIR) { $env:LOGS_DIR } else { Join-Path $main "logs" }
$logFile = Join-Path $logDir "overflow-check.log"
function Log($msg) { Write-TimestampedLog -LogFile $logFile -Message $msg }

$deployLock = Join-Path $main "data\deploying.lock"
$runFile = Join-Path $logDir "overflow-check.run"
$runId = "$PID-$([DateTime]::UtcNow.Ticks)"
New-Item -ItemType Directory -Path $logDir -Force | Out-Null
Set-Content -Path $runFile -Value $runId -Encoding ascii
function Test-Superseded {
    try { return (Get-Content $runFile -Raw -ErrorAction Stop).Trim() -ne $runId } catch { return $false }
}

try { (Get-Process -Id $PID).PriorityClass = "BelowNormal" } catch { }

$label = (git -C $repo log --oneline -1 $(if ($Sha) { $Sha } else { "HEAD" }) 2>$null) -join ""
if (-not $label) { $label = $Sha }
Log "開始：$label（$BaseUrl）"
if (-not $NoWait) { Start-Sleep -Seconds 90 }
# 只有對正式站跑才看部署鎖：新部署會換掉正在測的版本、而且部署完會再檢查一次。
# 手動對測試站（-BaseUrl http://localhost:32xx）跑不用等部署，低優先順序就不會搶到部署的 CPU
# （2026-11-30 驗證這支時正式站 1～2 分鐘部署一次，對測試站跑連續被中止 6 次）
$watchDeploy = $BaseUrl -match '^https?://(localhost|127\.0\.0\.1):3000/?$'
if ($watchDeploy -and (Test-Deploying -LockPath $deployLock)) { Log "略過：又有新的部署在跑，部署完會再檢查一次"; exit 0 }
if (Test-Superseded) { Log "略過：已經有更新的一輪檢查"; exit 0 }

$cli = Join-Path $main "node_modules\@playwright\test\cli.js"
$work = Join-Path ([IO.Path]::GetTempPath()) "kbs0830-overflow-check\$runId"
New-Item -ItemType Directory -Path $work -Force | Out-Null
$stdout = Join-Path $work "out.txt"
$stderr = Join-Path $work "err.txt"

try {
    # Playwright 升版後綁的是新的 Chromium，沒裝就整個跑不起來；已經裝過的話幾秒就結束（跟 e2e.yml 一樣）
    cmd /c "node `"$(Join-Path $main 'node_modules\playwright\cli.js')`" install chromium >nul 2>&1"

    $env:E2E_BASE_URL = $BaseUrl
    $env:FORCE_COLOR = "0"
    $started = Get-Date
    $nodeArgs = @("`"$cli`"", "test", "e2e/overflow-320.spec.ts", "--reporter=line", "--output", "`"$(Join-Path $work 'results')`"")
    $p = Start-Process -FilePath "node" -ArgumentList $nodeArgs -WorkingDirectory $repo -NoNewWindow -PassThru `
        -RedirectStandardOutput $stdout -RedirectStandardError $stderr
    $null = $p.Handle # 先拿 handle，不然結束後讀不到 ExitCode（PowerShell 5.1 的老問題）

    $stopReason = $null
    while (-not $p.WaitForExit(5000)) {
        if ($watchDeploy -and (Test-Deploying -LockPath $deployLock)) { $stopReason = "新的部署開始了，部署完會再檢查一次" }
        elseif (Test-Superseded) { $stopReason = "有更新的一輪檢查開始了" }
        elseif ((Get-Date) -gt $started.AddMinutes($TimeoutMinutes)) { $stopReason = "TIMEOUT" }
        if ($stopReason) {
            # 只砍自己開的這一棵（Playwright 的 node 跟它的 Chromium），不碰正式站的 node
            taskkill /T /F /PID $p.Id 2>&1 | Out-Null
            break
        }
    }
    $seconds = [int]((Get-Date) - $started).TotalSeconds
    if ($stopReason -and $stopReason -ne "TIMEOUT") { Log "中止（$seconds 秒）：$stopReason"; exit 0 }

    $output = @(Get-Content $stdout -Encoding utf8 -ErrorAction SilentlyContinue) + @(Get-Content $stderr -Encoding utf8 -ErrorAction SilentlyContinue)
    # spec 的失敗訊息是 expect(problems).toEqual([]) 的差異，每頁一行：+   "/path 多出 26px：…（右緣 346px「…」）",
    $problems = @($output | ForEach-Object { if ($_ -match '"(/\S* 多出 \d+px.*)",?\s*$') { $Matches[1] -replace '\\"', '"' } })

    if (-not $stopReason -and $p.ExitCode -eq 0) {
        Log "通過（$seconds 秒）：sitemap 每一頁 320px 寬都沒有左右滑"
        if (-not $NoAlert) {
            $body = "$label`n部署後的 320px 檢查通過，sitemap 每一頁都不會左右滑了。"
            foreach ($key in "overflow-320", "overflow-320-run") {
                $r = Clear-Alert -Key $key -Subject "320px 版面檢查已恢復正常" -Body $body
                if ($r) { Log "通知：$r" }
            }
        }
        exit 0
    }

    if ($problems.Count -gt 0) {
        Log "有 $($problems.Count) 頁在 320px 寬會左右滑（$seconds 秒）："
        $problems | ForEach-Object { Log "  $_" }
        if (-not $NoAlert) {
            $body = "部署的版本：$label`n`n" + ($problems -join "`n") + "`n`n" +
                "括號裡是撐出去的元素（最右邊的 3 個）。常見修法在 e2e/overflow-320.spec.ts 開頭的註解（min-w-0、minmax(0, 1fr)、wrap-anywhere、flex-wrap）。`n" +
                "重現：node scripts/test-server.js start，再 node scripts/test-server.js e2e e2e/overflow-320.spec.ts`n" +
                "完整紀錄：logs\overflow-check.log"
            Log "通知：$(Send-Alert -Key 'overflow-320' -CooldownMinutes 360 -Subject "320px 寬有 $($problems.Count) 頁會左右滑" -Body $body)"
            $r = Clear-Alert -Key "overflow-320-run" -Subject "320px 檢查又跑得完了" -Body "$label`n檢查本身恢復正常（這次有抓到溢出，另一封信有列出來）。"
            if ($r) { Log "通知：$r" }
        }
        exit 1
    }

    $why = if ($stopReason -eq "TIMEOUT") { "超過 $TimeoutMinutes 分鐘還沒跑完" } else { "Playwright exit $($p.ExitCode)" }
    $tail = $output | Where-Object { $_.Trim() } | Select-Object -Last 25
    Log "檢查沒跑完（$why，$seconds 秒）："
    $tail | ForEach-Object { Log "  $_" }
    if (-not $NoAlert) {
        $body = "部署的版本：$label`n原因：$why`n`n這封不代表版面有問題，是檢查本身沒跑完（正式站沒回應、Playwright 起不來之類）。`n" +
            "完整紀錄：logs\overflow-check.log`n`n" + ($tail -join "`n")
        Log "通知：$(Send-Alert -Key 'overflow-320-run' -CooldownMinutes 360 -Subject '部署後的 320px 檢查沒跑完' -Body $body)"
    }
    exit 1
}
finally {
    Remove-Item $work -Recurse -Force -ErrorAction SilentlyContinue
}
