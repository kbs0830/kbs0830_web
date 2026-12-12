# 部署鎖 data\deploying.lock 的判斷（2026-12-13，健康檢查報告 §10-3／§10-4）。用法：. (Join-Path $PSScriptRoot "lib\deploy-lock.ps1")
#
# deploy.ps1 開始時寫鎖（內容「<PID> <ISO 時間>」），finally 刪掉。部署被砍（CI 30 分鐘逾時、手動取消、部署中重開機）
# finally 就不會跑，鎖變成孤兒。以前 PowerShell 這邊只看「檔案在不在」：孤兒鎖一直在，
# watchdog 的前門落後／沒上線檢查、每晚全站掃描、溢出檢查全部靜默跳過，直到下一次部署跑完才恢復。
#
# 現在三個條件都成立才算「正在部署」：
#   1. 鎖存在
#   2. 30 分鐘內寫的（跟 host-health.js、test-server.js、scripts/lib/deploy-lock.mjs、preview-deploy.ps1 同一個上限）
#   3. 鎖裡記的 PID 還活著，而且不是被重用的 PID（那個程序比鎖晚啟動＝別的程序撿到同一個號碼）
# 鎖的內容讀不懂（舊格式、空檔）就只靠 30 分鐘判斷。孤兒鎖不刪：只是當成沒在部署，下一次部署會自己蓋掉、刪掉。

function Get-DeployLockState {
    param(
        [Parameter(Mandatory = $true)][string]$LockPath,
        [int]$MaxMinutes = 30
    )
    $state = [PSCustomObject]@{ Deploying = $false; Exists = $false; Orphan = $false; LockPid = 0; Reason = "沒有部署鎖" }
    $item = Get-Item -LiteralPath $LockPath -ErrorAction SilentlyContinue
    if (-not $item) { return $state }
    $state.Exists = $true
    $ageMin = [math]::Round(((Get-Date) - $item.LastWriteTime).TotalMinutes, 1)
    if ($item.LastWriteTime -lt (Get-Date).AddMinutes(-$MaxMinutes)) {
        $state.Orphan = $true
        $state.Reason = "部署鎖是 $ageMin 分鐘前的（超過 $MaxMinutes 分鐘），當成上次部署當掉留下的"
        return $state
    }
    $text = ""
    try { $text = ([IO.File]::ReadAllText($item.FullName)).Trim() } catch { }
    $lockPid = 0
    if (-not [int]::TryParse((($text -split '\s+', 2)[0]), [ref]$lockPid) -or $lockPid -le 0) {
        $state.Deploying = $true
        $state.Reason = "部署鎖 $ageMin 分鐘前寫的（內容沒有 PID，只靠時間判斷）"
        return $state
    }
    $state.LockPid = $lockPid
    $proc = Get-Process -Id $lockPid -ErrorAction SilentlyContinue
    if (-not $proc) {
        $state.Orphan = $true
        $state.Reason = "部署鎖的 PID $lockPid 已經不在（部署被砍掉、鎖沒刪），當成沒在部署"
        return $state
    }
    # 讀不到啟動時間（別的使用者／權限不足）就當成還是同一個程序
    $started = $null
    try { $started = $proc.StartTime } catch { }
    if ($started -and $started -gt $item.LastWriteTime.AddSeconds(5)) {
        $state.Orphan = $true
        $state.Reason = "部署鎖的 PID $lockPid 現在是別的程序（$($proc.ProcessName)，比鎖晚啟動），當成沒在部署"
        return $state
    }
    $state.Deploying = $true
    $state.Reason = "正在部署（PID $lockPid，$ageMin 分鐘前開始）"
    return $state
}

function Test-Deploying {
    param(
        [Parameter(Mandatory = $true)][string]$LockPath,
        [int]$MaxMinutes = 30
    )
    return (Get-DeployLockState -LockPath $LockPath -MaxMinutes $MaxMinutes).Deploying
}
