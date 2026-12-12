# 定期健康檢查：確認 kbs0830.com 的 origin（localhost:3000）還活著，
# 如果沒有回應就自動透過 Task Scheduler 重啟 kbs0830_NextJS；同時也確認 GitHub Actions
# self-hosted runner 還在跑，沒有就重啟 GitHubActionsRunner。
#
# 背景（網站）：Cloudflare Tunnel 跟 Next.js server 是兩個獨立的行程，tunnel 掛了不代表
# origin 也會掛——之前發生過 node.exe 無聲死掉、tunnel 卻繼續轉發，導致訪客
# 看了好幾小時的 "connection refused" 都沒人發現。這支腳本補上那個監控空缺。
#
# 背景（runner）：2026-07-25 發現 GitHubActionsRunner 這個 Task Scheduler 工作雖然顯示
# Ready，但 Runner.Listener.exe 進程其實已經無聲掛掉，導致 push 到 main 都不會觸發自動
# 部署，是手動查 GitHub Actions 才發現、手動重啟才復活。這裡跟網站檢查共用同一個 5 分鐘
# 排程一起巡，不另外開一個 Task Scheduler 任務。
#
# 健康檢查邏輯共用 scripts/lib/health-check.ps1（跟 verify-deploy.ps1 同一份，
# 只維護一份邏輯）。由 Task Scheduler 排程「kbs0830_Watchdog」每 5 分鐘執行一次。

[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$repo = Split-Path -Parent $PSScriptRoot
$logFile = Join-Path $repo "logs\watchdog.log"
$siteTaskName = "kbs0830_NextJS"
$runnerTaskName = "GitHubActionsRunner"
$runnerProcessName = "Runner.Listener"

. (Join-Path $PSScriptRoot "lib\logger.ps1")
. (Join-Path $PSScriptRoot "lib\health-check.ps1")
. (Join-Path $PSScriptRoot "lib\notify.ps1")
. (Join-Path $PSScriptRoot "lib\deploy-lock.ps1")

function Log($msg) { Write-TimestampedLog -LogFile $logFile -Message $msg }
# 通知結果也記進 log；沒寄（Clear-Alert 回 $null）就不寫
function Notify($result) { if ($result) { Log "通知：$result" } }

$exitCode = 0

# --- 維修模式（scripts\maintenance.ps1）：網站故意回 503，不要當成掛了去重啟、也不寄「網站掛了」---
$maintenanceFlag = Join-Path $repo "data\maintenance.flag"
$inMaintenance = Test-Path $maintenanceFlag
if ($inMaintenance -and (Get-Item $maintenanceFlag).LastWriteTime -lt (Get-Date).AddHours(-12)) {
    Notify (Send-Alert -Key "maintenance-long" -CooldownMinutes 720 -Subject "🟠 維修模式已經開超過 12 小時" `
        -Body "data\maintenance.flag 還在，網站沒快取到的頁面都顯示「維修中」，watchdog 也暫停自動重啟。`n忘了關的話：powershell -File scripts\maintenance.ps1 -Off")
}
if (-not $inMaintenance) { Notify (Clear-Alert -Key "maintenance-long" -Subject "✅ 維修模式已關閉") }

# --- 部署鎖（2026-12-13，scripts\lib\deploy-lock.ps1）---
# 正在部署＝鎖存在、30 分鐘內、寫鎖的 deploy.ps1 還活著。孤兒鎖（部署被砍、PID 已死）不算，下面的檢查照常跑。
$deployLockFile = Join-Path $repo "data\deploying.lock"
$deployState = Get-DeployLockState -LockPath $deployLockFile
$deploying = $deployState.Deploying

# --- 網站健康檢查 ---
# 部署中照樣檢查（uptime.log 記真實狀態），但失敗不重啟、不寄信、也不寄「恢復」：
# 2026-12-12 14:26:00 部署停站裝套件，14:26:12 watchdog 健檢失敗就把站重啟，跟部署互撞。
# deploy.ps1 自己會啟動／切槽／退回，失敗也會自己寄信；部署被砍掉的話鎖會變孤兒，下一輪就照常處理。
$deployDeferred = $false
if ($inMaintenance) {
    $result = @{ Success = $true; Reason = "維修模式，跳過" }
} else {
    $result = Test-SiteHealth -Url "http://localhost:3000/" -MaxWaitSeconds 10
}

if (-not $result.Success -and $deploying) {
    $deployDeferred = $true
    Log "[INFO] 網站健康檢查失敗，但$($deployState.Reason)：不重啟，交給 deploy.ps1（$($result.Reason)）"
} elseif (-not $result.Success) {
    # 正常時不寫 log，避免每 5 分鐘一筆灌爆 watchdog.log；只在異常/處理過程才記錄。
    Log "[WARN] 網站健康檢查失敗：$($result.Reason)"
    Log "嘗試重啟 Task Scheduler 工作 '$siteTaskName'"

    try {
        Stop-ScheduledTask -TaskName $siteTaskName -ErrorAction SilentlyContinue
        Start-Sleep -Seconds 2
        Start-ScheduledTask -TaskName $siteTaskName

        $recovery = Test-SiteHealth -Url "http://localhost:3000/" -MaxWaitSeconds 30

        if ($recovery.Success) {
            Log "[RECOVERED] 網站重啟後恢復正常：$($recovery.Reason)"
            # 自己修好的也通知一聲（冷卻 1 小時）：72 小時被砍那種事件，靠這個才會被注意到
            Notify (Send-Alert -Key "site-restarted" -Subject "網站曾無回應，已自動重啟恢復" `
                -Body "健康檢查失敗：$($result.Reason)`n重啟後：$($recovery.Reason)`n`n詳見 logs\watchdog.log")
        } else {
            Log "[FAILED] 網站重啟後仍然異常：$($recovery.Reason) —— 需要人工介入"
            Notify (Send-Alert -Key "site" -Subject "🔴 網站掛了，自動重啟救不回來" `
                -Body "健康檢查失敗：$($result.Reason)`n重啟後仍然異常：$($recovery.Reason)`n`n需要人工介入。之後恢復會再寄一封通知。")
            $exitCode = 1
        }
    } catch {
        Log "[FAILED] 網站重啟過程發生錯誤：$($_.Exception.Message)"
        Notify (Send-Alert -Key "site" -Subject "🔴 網站掛了，自動重啟救不回來" `
            -Body "健康檢查失敗：$($result.Reason)`n重啟過程錯誤：$($_.Exception.Message)`n`n需要人工介入。之後恢復會再寄一封通知。")
        $exitCode = 1
    }
}
if ($exitCode -eq 0 -and -not $deployDeferred) { Notify (Clear-Alert -Key "site" -Subject "✅ 網站已恢復正常") }

# --- 從外網經 Cloudflare Tunnel 打一次 ---
# 2026-10-29 那次是 origin 健康、Tunnel 斷了 4 天，上面的 localhost 檢查完全看不出來。
# origin 本身壞掉時上面已經處理過，這裡只在 origin 正常時看「外面連不連得進來」。
# Test-SiteHealth 會在 30 秒內重試，偶發的網路抖動不會誤報。
# 不自動重啟 Cloudflared：服務本身有「當機自動重啟」，而且一般權限重啟不了服務；這裡只負責讓人知道。
# 連續兩輪（間隔 5 分鐘）都失敗才寄信：2026-11-13 01:46 Tunnel 慢了一分鐘，一輪失敗就寄了「掛了」＋「恢復」兩封。
# 真的斷線最晚 10 分鐘內還是會知道。第一輪失敗記在 data\alerts\tunnel.pending。
$tunnelPending = Join-Path $repo "data\alerts\tunnel.pending"
if ($exitCode -eq 0 -and -not $inMaintenance -and -not $deployDeferred) {
    $public = Test-SiteHealth -Url "https://kbs0830.com/" -MaxWaitSeconds 30
    # 首頁跟 JS chunk 都是 Cloudflare 快取回的，Tunnel 斷了也照樣 200：2026-11-29 22:11 重開機後 Cloudflared（延遲啟動）晚了幾分鐘才起來，
    # 那段時間所有即時頁、API 都是 530，這裡卻記 p=1。再打一次 Cloudflare 一定不快取的 /api/（快取規則排除 /api/），回得來才算外網通
    if ($public.Success) {
        try {
            $probe = Invoke-WebRequest -Uri "https://kbs0830.com/api/v1" -UseBasicParsing -TimeoutSec 20 -Headers @{ "User-Agent" = "kbs0830-watchdog" }
            if ($probe.StatusCode -ne 200) {
                $public = [PSCustomObject]@{ Success = $false; Reason = "繞過快取的 /api/v1 回 $($probe.StatusCode)（首頁是 Cloudflare 快取回的，Tunnel 可能斷了）" }
            }
        } catch {
            $public = [PSCustomObject]@{ Success = $false; Reason = "繞過快取的 /api/v1 失敗：$($_.Exception.Message)（首頁是 Cloudflare 快取回的，Tunnel 可能斷了）" }
        }
    }
    if ($public.Success) {
        if (Test-Path $tunnelPending) {
            Remove-Item $tunnelPending -Force
            Log "外網檢查恢復（上一輪失敗只是一次，沒寄信）"
        }
        Notify (Clear-Alert -Key "tunnel" -Subject "✅ 外網已經連得到網站")
    } elseif (-not ((Test-Path $tunnelPending) -and (Get-Item $tunnelPending).LastWriteTime -gt (Get-Date).AddMinutes(-15))) {
        # 沒有「上一輪失敗」紀錄，或那筆已經是 15 分鐘前的（中間有成功過／被維修模式跳過）：當成第一次
        New-Item -ItemType Directory -Path (Split-Path $tunnelPending) -Force | Out-Null
        Set-Content -Path $tunnelPending -Value (Get-Date -Format o)
        Log "[WARN] 外網檢查失敗一次，下一輪再確認才通知：$($public.Reason)"
    } else {
        $svc = (Get-Service Cloudflared -ErrorAction SilentlyContinue).Status
        Log "[FAILED] origin 正常但外網連不到（連續兩輪）：$($public.Reason)（Cloudflared 服務：$svc）"
        Notify (Send-Alert -Key "tunnel" -Subject "🔴 外網連不到網站（origin 正常，疑似 Tunnel）" `
            -Body "localhost:3000 正常，但 https://kbs0830.com/ 失敗：$($public.Reason)`nCloudflared 服務狀態：$svc`n`n先試：系統管理員 PowerShell 跑 Restart-Service Cloudflared")
        $exitCode = 1
    }
}

# --- 可用率紀錄（2026-11-21，/status 的 90 天長條圖）---
# 上面的 log 只記異常，算不出「正常了多久」。這裡每一輪都記一行：時間 o=origin p=外網 m=維修模式（1／0，外網沒檢查是 -）。
# o 用「重啟之前」那次的結果：自動重啟救回來的那 5 分鐘也算掛過。約 4 MB／年；超過 2 MB 只留最後 40000 行（約 138 天）。
try {
    $uptimeFile = Join-Path $repo "data\uptime.log"
    $o = if ($inMaintenance) { "-" } elseif ($result.Success) { "1" } else { "0" }
    $p = "-"
    if ($public) { $p = if ($public.Success) { "1" } else { "0" } }
    $m = if ($inMaintenance) { "1" } else { "0" }
    Add-Content -Path $uptimeFile -Value "$(Get-Date -Format o) o=$o p=$p m=$m" -Encoding ASCII
    if ((Get-Item $uptimeFile).Length -gt 2MB) {
        $keep = Get-Content $uptimeFile -Tail 40000
        Set-Content -Path $uptimeFile -Value $keep -Encoding ASCII
    }
} catch { Log "[WARN] 寫 uptime.log 失敗：$($_.Exception.Message)" }

# --- 自家 FR24 雷達（2026-11-21，scripts/lib/radar.js）---
# server.js 每 30 秒在區網讀雷達、寫 data\radar.json；這裡只看裡面的 status，不自己連雷達。
#   - 離線超過 15 分鐘（讀不到／接收器斷線／卡在關機）→ 寄信（key radar）
#     11/20 fr24feed 卡在「關到一半」半小時，FR24 那邊照樣顯示 connected，網頁的 Restart 也救不回來，要拔電
#   - 08:00–21:00 連續 2 小時一架都沒收到 → 寄信（key radar-quiet）：天線鬆了、增益跑掉時就會這樣
#     （時段收窄：小港機場有宵禁，晚上本來就很少飛機——2026-11-21 使用者說的）
# status 超過 5 分鐘沒更新＝server.js 沒在讀（網站本身的問題，上面已經處理），這裡不判斷。雷達不是網站，不影響 $exitCode。
$radarFile = Join-Path $repo "data\radar.json"
if (Test-Path $radarFile) {
    $radar = $null
    try { $radar = [IO.File]::ReadAllText($radarFile, [Text.Encoding]::UTF8) | ConvertFrom-Json } catch { }
    if ($radar -and $radar.status -and $radar.status.lastOkAt) {
        $st = $radar.status
        $nowMs = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
        if ($nowMs - [double]$st.checkedAt -lt 5 * 60000) {
            $healthy = $st.reachable -and $st.rxConnected -and -not $st.shutdown
            # 2026-11-23 改安靜（使用者：「雷達離線會太吵」）：原本 60 分鐘冷卻，11/23 斷 11 小時寄了 11 封。
            # 現在只寄「離線」第一封＋「恢復」一封；一直沒好才每 24 小時提醒一次。watchdog.log 也只在真的寄信時記一行。
            # radar.since 記離線開始時間（最後一次正常），恢復信寫斷了多久
            $radarSince = Join-Path $repo "data\alerts\radar.since"
            if ($healthy) {
                $body = "雷達又收得到訊號了。"
                if (Test-Path $radarSince) {
                    $sinceMs = [double](Get-Content $radarSince -Raw)
                    $body = "雷達又收得到訊號了，這次離線約 $([math]::Round(($nowMs - $sinceMs) / 3600000, 1)) 小時。"
                }
                $result = Clear-Alert -Key "radar" -Subject "✅ 自家雷達恢復收訊" -Body $body
                if ($result) { Log "[RADAR] 恢復收訊"; Notify $result }
                if ($result -like "sent*") { Remove-Item $radarSince -Force -ErrorAction SilentlyContinue }
            } elseif ($nowMs - [double]$st.lastOkAt -gt 15 * 60000) {
                $why = "接收器（SDR 棒）斷線"
                if (-not $st.reachable) { $why = "讀不到雷達（樹莓派關機、網路斷了，或 IP 換了）→ 看樹莓派燈號，拔電重開" }
                elseif ($st.shutdown) { $why = "fr24feed 卡在關機中（網頁的 Restart 沒用：拔電重開，或 SSH 跑 sudo systemctl restart fr24feed）" }
                $mins = [math]::Round(($nowMs - [double]$st.lastOkAt) / 60000)
                $subject = "📡 自家雷達離線 $mins 分鐘"
                if ($mins -ge 120) { $subject = "📡 自家雷達仍然離線（$([math]::Round($mins / 60)) 小時）" }
                $result = Send-Alert -Key "radar" -CooldownMinutes 1440 -Subject $subject `
                    -Body "$why`n`n恢復時會再寄一封；一直沒好的話每 24 小時提醒一次。`n狀態頁：http://192.168.50.147:8754/"
                if ($result -notlike "cooldown*") {
                    Log "[RADAR] 雷達離線 $mins 分鐘：$why"
                    Notify $result
                    if ($result -like "sent*" -and -not (Test-Path $radarSince)) {
                        Set-Content -Path $radarSince -Value ([double]$st.lastOkAt) -NoNewline
                    }
                }
            }
            $hour = (Get-Date).Hour
            $quietMs = $nowMs - [double]$st.lastOkAt
            if ($st.lastAircraftAt) { $quietMs = $nowMs - [double]$st.lastAircraftAt }
            if ($healthy -and $st.aircraftNow -gt 0) {
                Notify (Clear-Alert -Key "radar-quiet" -Subject "✅ 自家雷達又收得到飛機了")
            } elseif ($healthy -and $hour -ge 8 -and $hour -lt 21 -and $quietMs -gt 2 * 3600000) {
                $result = Send-Alert -Key "radar-quiet" -Subject "📡 自家雷達 2 小時沒收到飛機" -CooldownMinutes 720 `
                    -Body "接收器有連上，但 2 小時以上一架都沒收到。通常是天線鬆了／被移動，或增益設定跑掉（settings 的 Process arguments 應該是 --gain 40）。`n`n解碼數字：http://192.168.50.147/dump1090/data/stats.json"
                if ($result -notlike "cooldown*") {
                    Log "[RADAR] 雷達在線但 $([math]::Round($quietMs / 60000)) 分鐘沒收到任何飛機"
                    Notify $result
                }
            }
        }
    }
}

# --- 雷達樹莓派的健康（2026-11-26，scripts/lib/radar-health.js）---
# server.js 每 15 分鐘 SSH 讀一次寫 data\radar-health.json，裡面的 problems 已經算好要不要通知（門檻、遲滯、信件內容都在 JS 那邊，有單元測試）：
#   pi-hot 溫度 75°C 以上（降到 70 以下才算恢復）、pi-power 供電不足／降頻、pi-sd 記憶卡唯讀／讀寫錯誤、pi-disk 空間 90%、
#   pi-mem 記憶體剩不到 80 MB、pi-ssh 雷達在線但 SSH 一小時連不上。
# 這裡只照 active 寄信（各自的冷卻）或寄恢復信。檔案超過 35 分鐘沒更新（漏讀兩次）＝server.js 沒在讀，網站本身的檢查已經處理，這裡不判斷。
$piFile = Join-Path $repo "data\radar-health.json"
if (Test-Path $piFile) {
    $pi = $null
    try { $pi = [IO.File]::ReadAllText($piFile, [Text.Encoding]::UTF8) | ConvertFrom-Json } catch { }
    $nowMs = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
    if ($pi -and $pi.problems -and ($nowMs - [double]$pi.checkedAt -lt 35 * 60000)) {
        foreach ($p in $pi.problems) {
            if ($p.active) {
                $result = Send-Alert -Key $p.key -CooldownMinutes ([int]$p.cooldown) -Subject $p.subject `
                    -Body "$($p.body)`n`n後台：https://kbs0830.com/admin/pi"
                if ($result -notlike "cooldown*") { Log "[PI] $($p.subject)"; Notify $result }
            } else {
                $result = Clear-Alert -Key $p.key -Subject $p.recover
                if ($result) { Log "[PI] $($p.recover)"; Notify $result }
            }
        }
    }
}

# --- 主機（桌機本身）的硬體紀錄（2026-12-02，scripts/lib/host-health.js）---
# server.js（正式站前門）每 60 秒取樣寫 data\host-health.json，problems 已經算好（門檻在 host-health.js 的 LIMITS，有單元測試）：
#   host-ram RAM ≥ 92% 持續 10 分鐘、host-commit 認可記憶體 ≥ 90% 持續 10 分鐘、host-disk-c C: 剩不到 30 GB、
#   host-gpu-hot GPU > 83°C 持續 5 分鐘、host-cpu-deploy CPU ≥ 95% 持續 30 分鐘而且正在部署、host-disk-health 磁碟健康不是 Healthy。
# 這裡只照 active 寄信（各自冷卻）或寄恢復信。檔案超過 10 分鐘沒更新＝前門沒在取樣，網站本身的檢查已經處理，這裡不判斷。
$hostFile = Join-Path $repo "data\host-health.json"
if (Test-Path $hostFile) {
    $hh = $null
    try { $hh = [IO.File]::ReadAllText($hostFile, [Text.Encoding]::UTF8) | ConvertFrom-Json } catch { }
    $nowMs = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
    if ($hh -and $hh.problems -and ($nowMs - [double]$hh.checkedAt -lt 10 * 60000)) {
        foreach ($p in $hh.problems) {
            if ($p.active) {
                $result = Send-Alert -Key $p.key -CooldownMinutes ([int]$p.cooldown) -Subject $p.subject `
                    -Body "$($p.body)`n`n後台：https://kbs0830.com/admin/ops（主機）・每分鐘的紀錄：logs\host\"
                if ($result -notlike "cooldown*") { Log "[HOST] $($p.subject)"; Notify $result }
            } else {
                $result = Clear-Alert -Key $p.key -Subject $p.recover
                if ($result) { Log "[HOST] $($p.recover)"; Notify $result }
            }
        }
    }
}

# --- 前門跑的程式是不是上線的版本（2026-12-01，scripts\lib\frontdoor-code.ps1）---
# 部署只換 Next 槽，前門（scripts\server.js＋它 require 的 scripts\lib）是長駐行程，改了要重啟才載入。deploy.ps1 會偵測並重啟，
# 這裡是保險：前門開機時記下的程式（data\frontdoor-code.json）跟上線那一槽 build 的 commit（槽資料夾的 kbs-commit.txt）比，前門的檔案有不一樣就是落後
# （12-01 安全修正 6cc1e59 推上去 33 分鐘沒生效就是這樣）。比的是上線的 commit、不是磁碟：build 失敗時磁碟比線上新，前門跟著舊版是對的。
# 部署中（$deploying，孤兒鎖不算）不看：前門在部署最後才重啟。連續兩輪（5 分鐘）都落後才寄信，6 小時一封；恢復寄一封。
# 不知道的情況（加這功能以前開的前門沒有紀錄、槽是以前 build 的沒有 commit、git 讀不到）不判斷
$fdPending = Join-Path $repo "data\alerts\frontdoor-stale.pending"
$fdLib = Join-Path $PSScriptRoot "lib\frontdoor-code.ps1"
if ((Test-Path $fdLib) -and -not $deploying) {
    . $fdLib
    $fd = Get-FrontDoorCode -CtlPath (Join-Path $PSScriptRoot "frontdoor-ctl.js")
    if ($fd.Info -and $fd.Info.behindDeployed -eq $true) {
        if ((Test-Path $fdPending) -and (Get-Item $fdPending).LastWriteTime -gt (Get-Date).AddMinutes(-15)) {
            Set-Content -Path $fdPending -Value (Get-Date -Format o)   # 一直落後就一直是「連續」，冷卻交給 Send-Alert
            $fix = if ($fd.ExitCode -eq 4) {
                "重啟前門就會載入（停幾秒）：PowerShell 跑 Stop-ScheduledTask kbs0830_NextJS; Start-ScheduledTask kbs0830_NextJS，或等下一次部署自動重啟。"
            } else {
                "磁碟上的程式也是舊的，重啟也沒用：多半是正式站資料夾沒跟上 origin/main（deploy.log 找「沒辦法 fast-forward」），先讓它跟上，下一次部署就會重啟前門。"
            }
            $result = Send-Alert -Key "frontdoor-stale" -CooldownMinutes 360 -Subject "🟠 前門跑的程式比上線的版本舊" `
                -Body "$($fd.Info.summary)`n`n$fix`n`n為什麼會這樣：部署只換 Next 槽，前門是長駐行程，程式改了要重啟才載入。deploy.ps1 會偵測並重啟，收到這封表示那一步沒做到（重啟失敗、手動換過槽，或前門是部署以外的時間被換掉程式）。"
            if ($result -notlike "cooldown*") { Log "[WARN] 前門程式落後（連續兩輪）：$($fd.Info.summary)"; Notify $result }
        } else {
            New-Item -ItemType Directory -Path (Split-Path $fdPending) -Force | Out-Null
            Set-Content -Path $fdPending -Value (Get-Date -Format o)
            Log "[WARN] 前門程式落後，下一輪還是這樣就寄信：$($fd.Info.summary)"
        }
    } elseif ($fd.Info -and $fd.Info.behindDeployed -eq $false) {
        if (Test-Path $fdPending) { Remove-Item $fdPending -Force; Log "前門程式已跟上線版本一致：$($fd.Info.summary)" }
        Notify (Clear-Alert -Key "frontdoor-stale" -Subject "✅ 前門已載入上線版本的程式" -Body $fd.Info.summary)
    }
}

# --- origin/main 有會部署的 commit 卻一直沒上線（2026-12-02，scripts\lib\undeployed.js）---
# 12-02 00:34 的 a07ebc2：runner 的 Worker 在 CPU 滿載時沒接到工作被 Listener 砍掉，deploy.ps1 根本沒跑，
# 所以 deploy.log 沒紀錄、deploy.ps1 的失敗信也不會寄。只能從結果看：上線那一槽的 commit 落後 origin/main，落後的內容又是會觸發部署的。
# 同一個 origin/main 頭連續 20 分鐘都這樣才寄（正常部署 1～3 分鐘，排隊／build 佇列最多再等一陣）；部署中（$deploying，孤兒鎖不算）不算。
# 6 小時一封；上線追上了寄一封恢復。查不到（沒有槽紀錄、git／網路失敗）就不判斷，不寄。
$undeployedFile = Join-Path $repo "data\alerts\undeployed.pending"   # 內容：<origin/main 頭> <第一次看到的時間 ISO>
if ((Get-Process -Name $runnerProcessName -ErrorAction SilentlyContinue) -and -not $deploying) {
    try {
        $liveCommit = if ($fd -and $fd.Info -and $fd.Info.slot) { "$($fd.Info.slot.commit)" } else { "" }
        if ($liveCommit) {
            $json = & node (Join-Path $PSScriptRoot "lib\undeployed.js") $repo $liveCommit 2>$null
            if ($LASTEXITCODE -eq 0 -and $json) {
                $ud = ($json | Out-String) | ConvertFrom-Json
                if (@($ud.pending).Count -gt 0) {
                    $since = $null
                    if (Test-Path $undeployedFile) {
                        $parts = (Get-Content $undeployedFile -Raw).Trim() -split " ", 2
                        if ($parts[0] -eq $ud.head -and $parts.Count -eq 2) { try { $since = [datetime]::Parse($parts[1]) } catch { } }
                    }
                    if (-not $since) {
                        New-Item -ItemType Directory -Path (Split-Path $undeployedFile) -Force | Out-Null
                        Set-Content -Path $undeployedFile -Value "$($ud.head) $((Get-Date).ToString('o'))"
                        Log "[WARN] origin/main 有 $(@($ud.pending).Count) 個會部署的 commit 還沒上線（線上是 $($liveCommit.Substring(0,7))），20 分鐘後還是這樣就寄信"
                    } elseif (((Get-Date) - $since).TotalMinutes -ge 20) {
                        $list = (@($ud.pending) | Select-Object -First 10 | ForEach-Object { "  $($_.sha.Substring(0,7)) $($_.subject)" }) -join "`n"
                        $result = Send-Alert -Key "undeployed" -CooldownMinutes 360 -Subject "🟠 push 上去的 commit 超過 20 分鐘沒上線" `
                            -Body "線上跑的是 $($liveCommit.Substring(0,7))，origin/main 在 $($ud.head.Substring(0,7))，中間有 $(@($ud.pending).Count) 個會觸發部署的 commit 還沒上線：`n`n$list`n`n先看 GitHub → Actions → Deploy to Desktop 最近一次 run 的結果，再看 logs\deploy.log 有沒有那次的紀錄。`n`nlog 完全沒有那次的紀錄，多半是 runner 的 Worker 沒接到工作（桌機 CPU 被測試站吃滿時 12-02 發生過，看 C:\actions-runner\_diag\Runner_*.log 的「kill running worker」）：GitHub 上對那次 run 按 Re-run，或 Actions → Deploy to Desktop → Run workflow 手動觸發一次。`n如果 deploy.log 有失敗紀錄，那邊已經寄過部署失敗信，修好再 push 就會重部署。"
                        if ($result -notlike "cooldown*") { Log "[WARN] origin/main 的 commit 超過 20 分鐘沒上線：$($ud.head.Substring(0,7)) vs 線上 $($liveCommit.Substring(0,7))"; Notify $result }
                    }
                } else {
                    if (Test-Path $undeployedFile) { Remove-Item $undeployedFile -Force; Log "線上已追上 origin/main（$($liveCommit.Substring(0,7))）" }
                    Notify (Clear-Alert -Key "undeployed" -Subject "✅ push 上去的 commit 已經上線")
                }
            }
        }
    } catch { Log "[WARN] 檢查 origin/main 有沒有沒上線的 commit 時出錯：$($_.Exception.Message)" }
}

# --- GitHub Actions self-hosted runner 存活檢查 ---
if (-not (Get-Process -Name $runnerProcessName -ErrorAction SilentlyContinue)) {
    Log "[WARN] GitHub Actions runner（$runnerProcessName.exe）沒有偵測到在跑"
    Log "嘗試重啟 Task Scheduler 工作 '$runnerTaskName'"

    try {
        Stop-ScheduledTask -TaskName $runnerTaskName -ErrorAction SilentlyContinue
        Start-Sleep -Seconds 2
        Start-ScheduledTask -TaskName $runnerTaskName
        Start-Sleep -Seconds 5

        if (Get-Process -Name $runnerProcessName -ErrorAction SilentlyContinue) {
            Log "[RECOVERED] GitHub Actions runner 重啟後恢復"
        } else {
            Log "[FAILED] GitHub Actions runner 重啟後仍然沒有偵測到進程 —— 需要人工介入"
            Notify (Send-Alert -Key "runner" -Subject "🔴 GitHub Actions runner 停了，自動部署不會動" `
                -Body "Runner.Listener 不在，重啟 '$runnerTaskName' 之後還是沒起來。`npush 到 main 的部署會一直排隊。")
            $exitCode = 1
        }
    } catch {
        Log "[FAILED] 重啟 GitHub Actions runner 過程發生錯誤：$($_.Exception.Message)"
        Notify (Send-Alert -Key "runner" -Subject "🔴 GitHub Actions runner 停了，自動部署不會動" `
            -Body "重啟 '$runnerTaskName' 過程錯誤：$($_.Exception.Message)`npush 到 main 的部署會一直排隊。")
        $exitCode = 1
    }
} else {
    Notify (Clear-Alert -Key "runner" -Subject "✅ GitHub Actions runner 已恢復")
}

# --- 每日備份（超過 24 小時沒成功備份才真的跑，失敗由 backup.ps1 自己寄信，不影響監控結果）---
& (Join-Path $PSScriptRoot "backup.ps1") -IfOlderThanHours 24 | Out-Null

# --- 開機通知（決策表 C2：重開機後寄一封「停了多久、怎麼停的」，同一次開機只寄一次）---
try { & (Join-Path $PSScriptRoot "boot-notice.ps1") | Out-Null } catch { Log "[WARN] boot-notice.ps1 失敗：$($_.Exception.Message)" }

# --- 週報（週一 09:00 後寄上一週）、月報（1 號 09:00 後寄上個月）；這一期寄過就跳過。內容同網站 /reports ---
foreach ($rp in "week", "month") {
    try { & (Join-Path $PSScriptRoot "report-mail.ps1") -Period $rp | Out-Null } catch { Log "[WARN] report-mail.ps1 -Period $rp 失敗：$($_.Exception.Message)" }
}

# --- 每季備份還原演練（超過 90 天沒演練才真的跑：從 GitHub 下載、解密、跟 D: 逐檔比，結果寄信）---
try { & (Join-Path $PSScriptRoot "restore-drill.ps1") -IfOlderThanDays 90 | Out-Null } catch { Log "[WARN] restore-drill.ps1 失敗：$($_.Exception.Message)" }

# --- 每月外部連結檢查（超過 30 天沒檢查才真的跑；有壞連結才寄信，沒壞就只記 logs\link-check.log）---
try { & (Join-Path $PSScriptRoot "link-check.ps1") -IfOlderThanDays 30 | Out-Null } catch { Log "[WARN] link-check.ps1 失敗：$($_.Exception.Message)" }

# --- 每晚全站掃描（03:00～06:00、每天一次；csp／a11y-sitemap／overflow-320 對正式站每一頁完整掃，平常合併只掃抽樣。丟到背景就回來，有問題寄信，結果 logs
ightly-scan.log）---
try { & (Join-Path $PSScriptRoot "nightly-scan.ps1") -IfDue | Out-Null } catch { Log "[WARN] nightly-scan.ps1 失敗：$($_.Exception.Message)" }

# --- Search Console 搜尋成效快取（後台報表用；超過 24 小時沒更新才抓，失敗只記 logs\search-console.log）---
try { & (Join-Path $PSScriptRoot "search-console-cache.ps1") -IfOlderThanHours 24 | Out-Null } catch { Log "[WARN] search-console-cache.ps1 失敗：$($_.Exception.Message)" }

# --- 伺服器端錯誤（TODO Q4）：logs\errors.log 是網站 onRequestError 寫的（頁面 render／API／Server Action 出錯）。
#     同一種錯誤（路徑＋訊息）最近 1 小時內 5 次以上才寄信（6 小時冷卻），偶爾一次只留在後台 /admin/ops 看 ---
try {
    $errLog = Join-Path (Split-Path -Parent $PSScriptRoot) "logs\errors.log"
    if (Test-Path $errLog) {
        $since = (Get-Date).ToUniversalTime().AddHours(-1)
        $recent = @(Get-Content $errLog -Tail 300 -Encoding utf8 | ForEach-Object { try { $_ | ConvertFrom-Json } catch { $null } } |
            Where-Object { $_ -and ([datetime]::Parse($_.t).ToUniversalTime() -gt $since) })
        $hot = @($recent | Group-Object { "$($_.path) $($_.message)" } | Where-Object { $_.Count -ge 5 } | Sort-Object Count -Descending | Select-Object -First 5)
        if ($hot.Count -gt 0) {
            $body = ($hot | ForEach-Object { "$($_.Count) 次　$($_.Name)" }) -join "`n"
            Notify (Send-Alert -Key "server-errors" -CooldownMinutes 360 -Subject "🟠 網站伺服器端一直在出錯" -Body ("最近 1 小時內同一種錯誤出現 5 次以上：`n`n$body`n`n完整紀錄：後台 /admin/ops「最近的伺服器錯誤」或 logs\errors.log"))
        } else {
            Notify (Clear-Alert -Key "server-errors" -Subject "✅ 伺服器端錯誤已經停了")
        }
    }
} catch { Log "[WARN] 伺服器錯誤檢查失敗：$($_.Exception.Message)" }

# --- 提醒信（reminders.json 排的日期到了就寄，每則只寄一次；失敗不影響監控結果）---
try { & (Join-Path $PSScriptRoot "reminders.ps1") | Out-Null } catch { Log "[WARN] reminders.ps1 失敗：$($_.Exception.Message)" }

exit $exitCode
