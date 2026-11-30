# 預覽站的一次性設定（TODO U3，2026-11-30）。要用「以系統管理員身分執行」的 PowerShell 跑（Claude 沒有管理員權限）：
#
#   powershell -ExecutionPolicy Bypass -File scripts\setup-preview.ps1            只建排程工作 kbs0830_Preview（預覽站本身，開機自動起、port 3300）
#   powershell -ExecutionPolicy Bypass -File scripts\setup-preview.ps1 -Ingress   再把 preview.kbs0830.com 加進 Cloudflare Tunnel 並重啟 Cloudflared
#
# ⚠️ -Ingress 要等「Cloudflare Access 的應用程式」已經建好才跑：Tunnel 一接上，preview.kbs0830.com 就連得到這台桌機的 3300；
#    沒有 Access 擋著的話，任何人都看得到預覽站。順序：① Access 應用程式 ② DNS ③ 這支加 -Ingress（步驟寫在 kbs-ops 技能檔）。
# 可以重複執行（每一步都是覆寫成目標狀態）；設定檔會先備份成 config.yml.bak-<時間>。不能用 ??、?.、三元運算子（PS 5.1）。

#Requires -RunAsAdministrator
param([switch]$Ingress)
$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$repo = Split-Path -Parent $PSScriptRoot
$user = "$env:USERDOMAIN\$env:USERNAME"
$taskName = "kbs0830_Preview"
$hostName = "preview.kbs0830.com"
$config = Join-Path $env:USERPROFILE ".cloudflared\config.yml"

# ── 1. 排程工作：直接執行 node.exe（不包 wrapper，理由見 kbs-ops 技能檔 parts/02），開機就跑、沒有 72 小時上限、掛了自動重啟 ──
$main = Get-ScheduledTask -TaskName "kbs0830_NextJS" -ErrorAction Stop
$node = $main.Actions[0].Execute   # 跟正式站同一支 node.exe（升級 Node 時兩個一起換）
$action = New-ScheduledTaskAction -Execute $node -Argument "scripts\preview-server.js" -WorkingDirectory $repo
$trigger = New-ScheduledTaskTrigger -AtStartup
$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType S4U -RunLevel Highest
$settings = New-ScheduledTaskSettingsSet -ExecutionTimeLimit ([TimeSpan]::Zero) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
  -MultipleInstances IgnoreNew -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)
Write-Host "[1/3] 排程工作 $taskName（node=$node）"
Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Force | Out-Null

# ── 2. 第一次 build（預覽站要有東西可以跑）並啟動 ──
Write-Host "[2/3] 第一次 build＋啟動（約 1～2 分鐘）"
& powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot "preview-deploy.ps1")

# ── 3. Tunnel：preview.kbs0830.com → localhost:3300（-Ingress 才做）──
if ($Ingress) {
    Write-Host "[3/3] Cloudflare Tunnel：加 $hostName → http://localhost:3300"
    if (-not (Test-Path $config)) { throw "找不到 $config" }
    $text = Get-Content $config -Raw -Encoding UTF8
    if ($text -match [regex]::Escape("hostname: $hostName")) {
        Write-Host "  已經有這一條了，不重複加"
    } else {
        Copy-Item $config "$config.bak-$(Get-Date -Format yyyyMMddHHmmss)"
        $lines = [System.Collections.Generic.List[string]]((Get-Content $config -Encoding UTF8))
        $idx = -1
        for ($i = 0; $i -lt $lines.Count; $i++) { if ($lines[$i] -match '^\s*-\s*service:\s*http_status:404') { $idx = $i } }
        if ($idx -lt 0) { throw "config.yml 裡找不到最後那條 http_status:404，不敢亂改，請手動加（見 kbs-ops 技能檔）" }
        $lines.Insert($idx, "    service: http://localhost:3300")
        $lines.Insert($idx, "  - hostname: $hostName")
        [System.IO.File]::WriteAllLines($config, $lines, (New-Object System.Text.UTF8Encoding($false)))
        Restart-Service Cloudflared
        Start-Sleep -Seconds 8
    }
} else {
    Write-Host "[3/3] 略過 Tunnel（Access 應用程式建好之後再加 -Ingress 跑一次）"
}

Write-Host ""
Write-Host "==== 檢查 ===="
$t = Get-ScheduledTask -TaskName $taskName
"{0,-18} 狀態={1} 登入方式={2} 上限={3}" -f $taskName, $t.State, $t.Principal.LogonType, $t.Settings.ExecutionTimeLimit
try { "本機 3300：HTTP {0}" -f (Invoke-WebRequest "http://localhost:3300/" -UseBasicParsing -TimeoutSec 8).StatusCode } catch { "本機 3300：{0}" -f $_.Exception.Message }
Get-Content $config | Select-Object -First 12
