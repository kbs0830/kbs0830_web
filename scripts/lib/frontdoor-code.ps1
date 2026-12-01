# 前門自己的程式有沒有變（2026-12-01）：deploy.ps1、watchdog.ps1 共用，測試腳本也直接 dot-source 這份（重啟、健檢用參數傳進來）。
#
# 為什麼要這個：前門（scripts\server.js）是排程工作 kbs0830_NextJS 起的長駐行程，部署只換底下的 Next 槽，
# 前門自己的程式（server.js 跟它 require 進來的 scripts\lib\*）改了不會重新載入。12-01 22:11 推上去的安全修正（6cc1e59）
# 因此在正式站沒有生效，22:44 手動重啟排程才載入（e2acc14 改的 scripts\lib\radar.js 也是那次才載入）。
# 前門開好後把 require.cache 的檔案跟雜湊寫進 data\frontdoor-code.json（scripts\lib\frontdoor-code.js），
# 這裡用 node scripts\frontdoor-ctl.js code 重新算磁碟上同一批檔案來比（不手寫清單：手寫一定會漏）。
#
# 這份是 dot-source 進去的：deploy.ps1 一開始就整份讀進記憶體，但這份要等執行到 dot-source 那行才讀，所以是 git merge 之後的版本。

# 回傳 { ExitCode; Info; Raw }：ExitCode 0 一樣、4 前門程式有變（重啟才會載入）、3 不知道（沒有版本紀錄或前門不在）、其他＝查不出來。
# Info 是 frontdoor-ctl.js code 的 JSON（summary 是一行白話：前門哪一版、Next 槽哪一版、哪些檔有變）
function Get-FrontDoorCode {
    param([Parameter(Mandatory)] [string]$CtlPath, [string]$DataDir)
    $a = @($CtlPath, "code")
    if ($DataDir) { $a += @("--data", $DataDir) }
    $out = & node @a 2>$null
    $code = $LASTEXITCODE
    $raw = (@($out) | ForEach-Object { "$_" }) -join ""
    $info = $null
    try { $info = $raw | ConvertFrom-Json } catch { }
    return [pscustomobject]@{ ExitCode = $code; Info = $info; Raw = $raw }
}

# 部署切槽完成、健檢過了之後呼叫：前門的程式有變就重啟前門（停幾秒），沒變就什麼都不做（零停機）。
#   -Restart   停掉再開前門（正式站：Stop-Site → Start-ScheduledTask → Wait-SiteReady）
#   -Verify    重啟後的健檢，回 $true／$false（正式站：verify-deploy.ps1）
#   -IsRunning 前門有沒有在跑（沒有版本紀錄時用：在跑＝加這個功能以前開的舊前門，重啟一次；沒在跑就不動）
#   -AlreadyRestarted 這次部署已經用「重啟換槽」重啟過了（前門不能用時的退路），只記版本
# 回傳 same／restarted／already-restarted／not-running／error；重啟後版本不對或健檢沒過就丟例外（deploy.ps1 會寄部署失敗信）
function Sync-FrontDoorCode {
    param(
        [Parameter(Mandatory)] [string]$CtlPath,
        [string]$DataDir,
        [Parameter(Mandatory)] [scriptblock]$Log,
        [Parameter(Mandatory)] [scriptblock]$Restart,
        [Parameter(Mandatory)] [scriptblock]$Verify,
        [Parameter(Mandatory)] [scriptblock]$IsRunning,
        [switch]$AlreadyRestarted
    )
    $r = Get-FrontDoorCode -CtlPath $CtlPath -DataDir $DataDir
    if ($AlreadyRestarted) {
        & $Log "前門這次部署已經重啟過（重啟換槽），載入的就是磁碟上的程式。版本：$(if ($r.Info) { $r.Info.summary } else { '（版本紀錄還沒寫好）' })"
        return "already-restarted"
    }
    $summary = if ($r.Info) { $r.Info.summary } else { $r.Raw }
    switch ($r.ExitCode) {
        0 {
            & $Log "前門程式沒變，不用重啟。版本：$summary"
            return "same"
        }
        4 {
            & $Log "前門程式有變，重啟前門（Stop／Start-ScheduledTask，會停幾秒）。$summary"
        }
        3 {
            if (-not (& $IsRunning)) {
                & $Log "[WARN] 前門沒在跑，查不到版本（$summary）；不處理"
                return "not-running"
            }
            & $Log "前門在跑但沒有版本紀錄（$summary）：當成程式有變，重啟一次前門（會停幾秒）"
        }
        default {
            & $Log "[WARN] 查不出前門版本（frontdoor-ctl code exit $($r.ExitCode)）：$($r.Raw)；這次不重啟"
            return "error"
        }
    }
    $oldPid = if ($r.Info -and $r.Info.running) { $r.Info.running.pid } else { 0 }
    $t0 = Get-Date
    & $Restart | Out-Null
    # 版本紀錄在前門開始聽 port 之後才寫：網站回得了不代表已經寫好，最多再等 20 秒
    $after = $null
    for ($i = 0; $i -lt 40; $i++) {
        $after = Get-FrontDoorCode -CtlPath $CtlPath -DataDir $DataDir
        if ($after.ExitCode -eq 0 -and $after.Info.running.pid -ne $oldPid) { break }
        Start-Sleep -Milliseconds 500
    }
    $secs = [math]::Round(((Get-Date) - $t0).TotalSeconds, 1)
    if (-not ($after.ExitCode -eq 0 -and $after.Info.running.pid -ne $oldPid)) {
        $what = if ($after.Info) { $after.Info.summary } else { "frontdoor-ctl code exit $($after.ExitCode) $($after.Raw)" }
        throw "前門重啟後（$secs 秒）版本還是不對：$what"
    }
    if (-not (@(& $Verify) | Select-Object -Last 1)) {
        throw "前門重啟後健檢沒過（Next 槽重啟前已經驗證過，問題多半在前門程式本身）。退路：建 data\frontdoor.disabled 再 Stop／Start-ScheduledTask kbs0830_NextJS（單一 process 模式），或 revert 前門的改動再部署"
    }
    & $Log "前門已重啟並載入新程式（$secs 秒，健檢通過）。版本：$($after.Info.summary)"
    return "restarted"
}
