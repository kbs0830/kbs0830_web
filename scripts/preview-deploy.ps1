# 預覽站部署（TODO U3，2026-11-30）：把指定的版本 build 到乾淨副本 .preview，重啟預覽站（port 3300、preview.kbs0830.com，只有站長進得去）。
#
#   powershell -File scripts\preview-deploy.ps1                 預設：origin/preview 分支（沒有就用 origin/main）
#   powershell -File scripts\preview-deploy.ps1 -Ref origin/xxx  指定分支或 commit
#
# 怎麼把「還沒進 main 的改動」放上預覽站：在自己的 worktree 裡 commit 好，`git push -f origin HEAD:preview`——
# .github/workflows/preview.yml 會在 push 到 preview 分支時呼叫這支。正式站（main）完全不受影響。
#
# 跟正式站部署的差別：只有一個槽（build 時預覽站會中斷約 10 秒，沒關係）、build 用低 CPU 優先順序、正在部署就先等（不跟正式部署搶 CPU，
# 2026-11-29 的教訓）、資料在 data-preview、不清 Cloudflare 快取（預覽站不快取）。排程工作 kbs0830_Preview 還沒建（scripts\setup-preview.ps1，要管理員）
# 時只 build、不重啟。
# 不能用 ??、?.、三元運算子（PS 5.1）。

param([string]$Ref = "")

[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$repo = Split-Path -Parent $PSScriptRoot
$logFile = Join-Path $repo "logs\preview-deploy.log"
$preview = Join-Path $repo ".preview"
$taskName = "kbs0830_Preview"
. (Join-Path $PSScriptRoot "lib\logger.ps1")
function Log($msg) { Write-TimestampedLog -LogFile $logFile -Message $msg }

Set-Location $repo
try {
    # 正在部署就先等（最多 15 分鐘）：不跟正式站的 build 搶 CPU
    $lock = Join-Path $repo "data\deploying.lock"
    $until = (Get-Date).AddMinutes(15)
    while ((Test-Path $lock) -and (Get-Date) -lt $until -and ((Get-Item $lock).LastWriteTime -gt (Get-Date).AddMinutes(-30))) {
        Log "正式站正在部署，等一下…"
        Start-Sleep -Seconds 15
    }

    git fetch origin 2>&1 | ForEach-Object { Log "  $_" }
    if (-not $Ref) {
        git rev-parse --verify --quiet origin/preview 2>$null | Out-Null
        $Ref = if ($LASTEXITCODE -eq 0) { "origin/preview" } else { "origin/main" }
    }
    Log "===== 預覽站部署：$Ref ====="

    if (-not (Test-Path (Join-Path $preview ".git"))) {
        git worktree prune
        git worktree add --detach $preview $Ref 2>&1 | ForEach-Object { Log "  $_" }
    } else {
        git -C $preview checkout -f --detach $Ref 2>&1 | ForEach-Object { Log "  $_" }
    }
    if ($LASTEXITCODE -ne 0) { throw "checkout $Ref 失敗" }
    Log "build 的是 $((git -C $preview log --oneline -1) -join '')"

    # node_modules：預覽站跟正式站用同一份（往上層找）；PR 改了套件的版本不在這裡處理
    Copy-Item (Join-Path $preview "tsconfig.json") (Join-Path $preview "tsconfig.deploy.json") -Force
    $env:NEXT_DIST_DIR = ".next-preview"
    $env:DATA_DIR = Join-Path $repo "data-preview"
    $env:LOGS_DIR = Join-Path $repo "logs-preview"
    $env:BLOG_DRAFTS_DIR = Join-Path $repo "content\drafts"
    New-Item -ItemType Directory -Path $env:DATA_DIR, $env:LOGS_DIR -Force | Out-Null
    # 低於正常的 CPU 優先順序（子程序會繼承）：正式站的 server 跟部署優先
    try { (Get-Process -Id $PID).PriorityClass = "BelowNormal" } catch { }
    Set-Location $preview
    Log "next build → .preview\.next-preview"
    # next 的位置：往上層找 node_modules（在 .claude\worktrees\<名字> 裡手動測試時，node_modules 在正式站資料夾）
    $nextBin = $null
    for ($d = $repo; $d -and -not $nextBin; $d = Split-Path -Parent $d) {
        $c = Join-Path $d "node_modules\next\dist\bin\next"
        if (Test-Path $c) { $nextBin = $c }
    }
    if (-not $nextBin) { throw "找不到 node_modules\next（要在有裝套件的資料夾裡）" }
    node $nextBin build 2>&1 | ForEach-Object { Log "  $_" }
    $buildExit = $LASTEXITCODE
    Remove-Item Env:NEXT_DIST_DIR, Env:DATA_DIR, Env:LOGS_DIR, Env:BLOG_DRAFTS_DIR -ErrorAction SilentlyContinue
    Set-Location $repo
    if ($buildExit -ne 0) { throw "build 失敗（exit $buildExit），預覽站維持原樣" }

    $task = Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
    if (-not $task) {
        Log "[INFO] 排程工作 $taskName 還沒建（要用管理員視窗跑 scripts\setup-preview.ps1）：build 好了但沒有重啟"
    } else {
        Stop-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
        Start-Sleep -Seconds 2
        Start-ScheduledTask -TaskName $taskName
        $ok = $false
        for ($i = 0; $i -lt 40 -and -not $ok; $i++) {
            Start-Sleep -Milliseconds 500
            try { Invoke-WebRequest "http://localhost:3300/" -UseBasicParsing -TimeoutSec 3 | Out-Null; $ok = $true } catch { if ($_.Exception.Response) { $ok = $true } }
        }
        Log $(if ($ok) { "預覽站已重啟：http://localhost:3300/" } else { "[WARN] 重啟後 20 秒內 3300 沒回應，看 logs-preview\server.log" })
        if (-not $ok) { exit 1 }
    }
} catch {
    Log "[FAILED] $($_.Exception.Message)"
    exit 1
}
