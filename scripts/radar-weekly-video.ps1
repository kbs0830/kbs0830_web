# 雷達週報短片：每週日由排程工作 kbs0830_RadarWeeklyVideo 呼叫（桌機限定，data/radar.json 只在這台）
# 做的事：跑 scripts/radar-weekly-video.py → 成品在 data/radar-video/<日期>/（video.mp4、cover.png、meta.txt）
# 紀錄：logs/radar-video.log。上傳 YouTube 要手動（需要登入帳號授權）。
# ⚠️ 這個檔有中文，要存成 UTF-8 with BOM（桌機排程用 Windows PowerShell 5.1，沒 BOM 會當 Big5 讀）。
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$log  = Join-Path $root 'logs\radar-video.log'
New-Item -ItemType Directory -Force -Path (Split-Path $log) | Out-Null

function Write-Log([string]$msg) {
    "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')  $msg" | Add-Content -Path $log -Encoding UTF8
}

$python = Join-Path $env:LOCALAPPDATA 'Python\bin\python3.exe'
if (-not (Test-Path $python)) { $python = 'python3' }
$env:PYTHONUTF8 = '1'
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)  # 讀 python 的 UTF-8 輸出，不然紀錄檔中文會亂碼

try {
    Write-Log '開始產生雷達週報短片'
    $out = & $python (Join-Path $root 'scripts\radar-weekly-video.py') 2>&1 | Out-String
    if ($LASTEXITCODE -ne 0) { throw "python 結束碼 $LASTEXITCODE`n$out" }
    Write-Log ("完成：" + ($out.Trim() -replace "\r?\n", ' | '))
} catch {
    Write-Log ("失敗：" + $_.Exception.Message)
    exit 1
}
