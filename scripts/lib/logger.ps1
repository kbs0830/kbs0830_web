# 共用的時間戳記 log 寫入邏輯，被 deploy.ps1 / watchdog.ps1 共用。
# 統一格式方便之後直接用同一套工具（例如 tail、grep）去看不同腳本的 log，
# 也統一做 5MB 自動輪替（跟 scripts/lib/log-rotate.js 的 rotateIfNeeded 邏輯一致）。
# 2026-12-13（健檢 §6.7）：以前「先刪 .1 再改名」只留一份舊的，改名失敗時舊的已經沒了；
# 現在 .4→.5…本檔→.1 依序改名（Move-Item -Force 直接蓋過），留 .1～.5，每一步各自 try，輪替失敗照樣往原檔寫

$script:MAX_LOG_BYTES = 5MB
$script:LOG_KEEP = 5

function Invoke-LogRotate([string]$LogFile) {
    try {
        if (-not (Test-Path $LogFile)) { return }
        if ((Get-Item $LogFile).Length -le $script:MAX_LOG_BYTES) { return }
    } catch { return }
    for ($i = $script:LOG_KEEP - 1; $i -ge 1; $i--) {
        if (Test-Path "$LogFile.$i") {
            try { Move-Item -LiteralPath "$LogFile.$i" -Destination "$LogFile.$($i + 1)" -Force -ErrorAction Stop } catch { }
        }
    }
    try { Move-Item -LiteralPath $LogFile -Destination "$LogFile.1" -Force -ErrorAction Stop } catch { }
}

function Write-TimestampedLog {
    param(
        [Parameter(Mandatory)] [string]$LogFile,
        [Parameter(Mandatory)] [string]$Message
    )

    $logDir = Split-Path -Parent $LogFile
    if (-not (Test-Path $logDir)) { New-Item -ItemType Directory -Path $logDir -Force | Out-Null }

    Invoke-LogRotate $LogFile

    $line = "[$(Get-Date -Format o)] $Message"
    Write-Host $line
    try { Add-Content -Path $LogFile -Value $line -Encoding utf8 -ErrorAction Stop } catch { }
}
