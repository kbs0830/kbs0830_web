# 開機後自動開直播（背景、不跳視窗）：等網路 → 啟動 obs-watch.js、obs-music.js（輸出寫 logs\*.log）→ 啟動 OBS 並開始串流。
# 取代 Startup 資料夾裡舊的 start-live-stream.bat（那個會留一個黑色視窗）。呼叫方是 scripts\startup\start-live-stream.vbs（隱藏視窗）。
# 兩支 node 腳本各自有單一實例鎖（obs-watch 47833、obs-music 47832；舊版 obs-watch 用 47831，新版偵測到舊版還在就並行、不去殺），OBS 已經在跑就不再開，所以重複執行是安全的。
# 用法：powershell -File scripts\start-live-stream.ps1 [-LogDir <資料夾>] [-SkipWait] [-SkipObs]
# 這支有中文，要存成 UTF-8 with BOM（桌機排程跟開機用 Windows PowerShell 5.1）。
param(
  [string]$LogDir = (Join-Path $PSScriptRoot "..\logs"),
  [switch]$SkipWait,
  [switch]$SkipObs
)
$ErrorActionPreference = "Continue"
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null
$LogDir = (Resolve-Path $LogDir).Path
$launchLog = Join-Path $LogDir "start-live-stream.log"
function Write-Launch($msg) { Add-Content -Path $launchLog -Value ("{0:yyyy-MM-dd HH:mm:ss} {1}" -f (Get-Date), $msg) -Encoding utf8 }

# log 大小限制：開機時超過 1 MB 就留一份 .old（只留一份）、重新開始
function Rotate-Log($path) {
  if ((Test-Path $path) -and (Get-Item $path).Length -gt 1MB) { Move-Item -Force $path "$path.old" }
}

Write-Launch "開機啟動開始"
if (-not $SkipWait) {
  # 等網路（最多約 3 分鐘），再多等 10 秒讓網站跟桌面就緒
  for ($i = 0; $i -lt 60; $i++) {
    if (Test-Connection -ComputerName kbs0830.com -Count 1 -Quiet) { break }
    Start-Sleep -Seconds 3
  }
  Start-Sleep -Seconds 10
}

$node = (Get-Command node -ErrorAction SilentlyContinue).Source
if (-not $node) { Write-Launch "找不到 node，結束"; exit 1 }

foreach ($name in "obs-watch", "obs-music") {
  $script = Join-Path $PSScriptRoot "$name.js"
  $out = Join-Path $LogDir "$name.log"
  $err = Join-Path $LogDir "$name.err.log"
  Rotate-Log $out; Rotate-Log $err
  # node 腳本自己會因為鎖而結束（印「已經有一份在跑」到 log），所以不用先檢查有沒有在跑
  Start-Process -FilePath $node -ArgumentList "`"$script`"" -WindowStyle Hidden -RedirectStandardOutput $out -RedirectStandardError $err
  Write-Launch "啟動 $name → $out"
}

if (-not $SkipObs) {
  if (Get-Process -Name obs64 -ErrorAction SilentlyContinue) {
    Write-Launch "OBS 已經在跑，不重開"
  } else {
    Start-Process -FilePath "C:\Program Files\obs-studio\bin\64bit\obs64.exe" -WorkingDirectory "C:\Program Files\obs-studio\bin\64bit" `
      -ArgumentList "--startstreaming", "--minimize-to-tray", "--disable-shutdown-check" -WindowStyle Minimized
    Write-Launch "啟動 OBS（--startstreaming）"
  }
}
Write-Launch "完成"
