# 故障演練（TODO C1，2026-11-29）：故意把網站停掉，看 watchdog 自己救不救得回來、有沒有寄信。
# 「設好了」跟「真的有用」是兩回事（9 月兩個「已修復」就是沒生效）：這支腳本就是定期證明 watchdog 還在工作。
#
# 流程：
#   1. 先確認現在一切正常（網站健康、沒有維修模式）——不正常就不演練，免得雪上加霜
#   2. Stop-ScheduledTask kbs0830_NextJS，確認 localhost:3000 真的不回應了
#   3. 不插手，等 watchdog（每 5 分鐘一輪）自己重啟；最多等 $MaxWaitMinutes 分鐘，每 10 秒看一次
#   4. 恢復後，從 logs\watchdog.log 看 watchdog 有沒有記下 RECOVERED、有沒有寄通知
#   5. 結果寫 logs\drill.log，寄一封信（✅ 演練通過／🔴 演練失敗），成功就寫 data\last-failure-drill.txt
#   超時沒恢復＝演練失敗：腳本自己 Start-ScheduledTask 把網站救回來（不能讓演練變成真的停站）。
#
# 停站時間：watchdog 每 5 分鐘一輪，平均約 2～3 分鐘、最久約 5～6 分鐘。請挑凌晨。
# 只用 Stop/Start-ScheduledTask（不 taskkill）。不需要管理員權限。
#
# 手動跑：powershell -File scripts\failure-drill.ps1 -Force
# 沒有 -Force 時只在凌晨 02:00～05:00 跑，而且距離上次演練要超過 -IfOlderThanDays 天（排程每天凌晨呼叫一次，每月才真的跑）。

param(
    [switch]$Force,
    [int]$IfOlderThanDays = 30,
    [int]$MaxWaitMinutes = 9
)

[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$repo = Split-Path -Parent $PSScriptRoot
$logFile = Join-Path $repo "logs\drill.log"
$watchdogLog = Join-Path $repo "logs\watchdog.log"
$stampFile = Join-Path $repo "data\last-failure-drill.txt"
$maintenanceFlag = Join-Path $repo "data\maintenance.flag"
$siteTaskName = "kbs0830_NextJS"
$url = "http://localhost:3000/"

if (-not $Force) {
    $hour = (Get-Date).Hour
    if ($hour -lt 2 -or $hour -ge 5) { exit 0 }
    if ((Test-Path $stampFile) -and (Get-Item $stampFile).LastWriteTime -gt (Get-Date).AddDays(-$IfOlderThanDays)) { exit 0 }
}

. (Join-Path $PSScriptRoot "lib\logger.ps1")
. (Join-Path $PSScriptRoot "lib\health-check.ps1")
. (Join-Path $PSScriptRoot "lib\notify.ps1")
function Log($msg) { Write-TimestampedLog -LogFile $logFile -Message $msg }

# 1. 前置檢查
if (Test-Path $maintenanceFlag) { Log "[SKIP] 維修模式中，不演練"; exit 0 }
$before = Test-SiteHealth -Url $url -MaxWaitSeconds 15
if (-not $before.Success) { Log "[SKIP] 演練前網站就不正常：$($before.Reason)（先讓 watchdog 處理，不演練）"; exit 0 }

$started = Get-Date
$ok = $false
$summary = ""
$recoverSeconds = $null
Log "=== 故障演練開始：停掉 $siteTaskName ==="

try {
    # 2. 停站
    Stop-ScheduledTask -TaskName $siteTaskName
    $down = $false
    for ($i = 0; $i -lt 20; $i++) {
        Start-Sleep -Seconds 1
        try { Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 2 | Out-Null } catch { $down = $true; break }
    }
    if (-not $down) { throw "停掉工作後 localhost:3000 還是有回應（可能有別的行程在服務），演練無效" }
    Log "網站已停（$([int]((Get-Date) - $started).TotalSeconds) 秒），等 watchdog 自己救"

    # 3. 等 watchdog；每 10 秒看一次，最多 $MaxWaitMinutes 分鐘
    $deadline = $started.AddMinutes($MaxWaitMinutes)
    $recovered = $false
    while ((Get-Date) -lt $deadline) {
        Start-Sleep -Seconds 10
        try {
            $r = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 3
            if ($r.StatusCode -eq 200) { $recovered = $true; break }
        } catch {}
    }
    if (-not $recovered) { throw "$MaxWaitMinutes 分鐘內 watchdog 沒有把網站救回來（演練腳本會自己啟動網站）" }
    $recoverSeconds = [int]((Get-Date) - $started).TotalSeconds
    Log "網站在 $recoverSeconds 秒後恢復"

    # 4. watchdog 有沒有留下紀錄、寄通知（它是恢復後才寫，多等幾秒）
    Start-Sleep -Seconds 20
    $recent = @()
    if (Test-Path $watchdogLog) {
        $recent = @(Get-Content $watchdogLog -Tail 40 -Encoding utf8 | Where-Object {
            $m = [regex]::Match($_, '^\[([^\]]+)\]')
            $m.Success -and ([datetimeoffset]::Parse($m.Groups[1].Value).LocalDateTime -ge $started)
        })
    }
    $sawRecovered = [bool]($recent | Where-Object { $_ -match "RECOVERED" })
    $mailLine = $recent | Where-Object { $_ -match "通知：" } | Select-Object -First 1
    $summary = "停站到恢復：$recoverSeconds 秒`nwatchdog 記下 RECOVERED：" + $(if ($sawRecovered) { "有" } else { "沒有" }) + "`n通知：" + $(if ($mailLine) { ($mailLine -replace '^\[[^\]]+\]\s*', '') } else { "watchdog.log 沒看到（可能在冷卻時間內，1 小時內寄過）" })
    if (-not $sawRecovered) { throw "網站恢復了，但 watchdog.log 沒有 RECOVERED（可能是別的原因讓它恢復，不是 watchdog）`n$summary" }
    $ok = $true
    Log "[OK] 故障演練通過：$recoverSeconds 秒恢復"
} catch {
    Log "[FAILED] 故障演練失敗：$($_.Exception.Message)"
    $summary = "$summary`n`n$($_.Exception.Message)".Trim()
} finally {
    # 不管成功失敗，結束時網站一定要是活的
    $final = Test-SiteHealth -Url $url -MaxWaitSeconds 5
    if (-not $final.Success) {
        Log "網站還沒恢復，演練腳本自己啟動 $siteTaskName"
        Start-ScheduledTask -TaskName $siteTaskName
        $final = Test-SiteHealth -Url $url -MaxWaitSeconds 40
        Log ("自己啟動後：" + $final.Reason)
        if (-not $final.Success) { $summary = "$summary`n⚠️ 演練腳本自己啟動後網站仍然異常，要人工處理".Trim() }
    }
}

if ($ok) {
    Set-Content -Path $stampFile -Value (Get-Date -Format o)
    $r = Send-AlertMail -Subject "✅ 故障演練通過（每月一次）" -Body ("故意停掉網站，watchdog 自己救回來了。`n`n" + $summary + "`n`n下次演練：約 $IfOlderThanDays 天後。")
} else {
    # 失敗不寫 stamp：隔天凌晨再試（寄信有 1 天冷卻）
    $r = Send-Alert -Key "failure-drill" -CooldownMinutes 1440 -Subject "🔴 故障演練失敗：watchdog 可能沒在工作" -Body ("故意停掉網站後，watchdog 沒有照預期救回來。`n`n" + $summary + "`n`n先看 logs\watchdog.log、logs\drill.log，以及 watchdog 排程（kbs0830_Watchdog）是不是還在跑。")
}
Log "  通知：$r"
if (-not $ok) { exit 1 }
