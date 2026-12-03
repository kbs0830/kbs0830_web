# 自動通知：部署失敗、watchdog 修不好時寄信，被 deploy.ps1 / watchdog.ps1 共用。
# 收寄件都是 otemon.pcwork@gmail.com（CLAUDE.md：系統自動通知一律用這個，不用真人信箱）。
#
# 帳密放 .env.local 的 ALERT_SMTP_USER / ALERT_SMTP_PASS（Gmail「應用程式密碼」，不是登入密碼），
# 收件人 ALERT_EMAIL_TO 沒填就寄給自己。沒設定就只回傳 skipped、不寄，不影響部署/監控本身。
# 為什麼不用 Windows 認證管理員或 Export-Clixml 加密：watchdog 是 S4U 身分執行，S4U 沒有
# 使用者的 DPAPI 金鑰，那兩種都解不開，只能讀一般檔案。
#
# 同一個 Key 在冷卻時間內只寄一次：watchdog 每 5 分鐘跑一次，一直壞的話不能每 5 分鐘一封。
# 狀態檔放 data/alerts/（gitignore），檔案存在＝這個 Key 目前是「已通知、尚未恢復」。

$script:NotifyRepo = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$script:AlertStateDir = Join-Path $script:NotifyRepo "data\alerts"

function Get-AlertConfig {
    $envFile = Join-Path $script:NotifyRepo ".env.local"
    $cfg = @{}
    if (Test-Path $envFile) {
        foreach ($line in Get-Content $envFile -Encoding utf8) {
            if ($line -match '^\s*(ALERT_[A-Z_]+)\s*=\s*"?(.*?)"?\s*$') { $cfg[$Matches[1]] = $Matches[2] }
        }
    }
    if (-not $cfg.ALERT_SMTP_USER -or -not $cfg.ALERT_SMTP_PASS) { return $null }
    if (-not $cfg.ALERT_EMAIL_TO) { $cfg.ALERT_EMAIL_TO = $cfg.ALERT_SMTP_USER }
    return $cfg
}

function Send-AlertMail {
    # -Attachments：附件檔路徑（選用）。Gmail 整封信上限 25MB，附件經 base64 會膨脹約 1/3，所以原始檔合計超過 17MB 就不附、信裡註明（信照寄）。
    # -DryRun：不連 SMTP，只回傳「會寄什麼」（驗證用，不需要帳密）。
    param([Parameter(Mandatory)] [string]$Subject, [Parameter(Mandatory)] [string]$Body, [string[]]$Attachments = @(), [switch]$DryRun)

    $attachNote = ""
    $files = @()
    if ($Attachments.Count -gt 0) {
        $files = @($Attachments | Where-Object { $_ -and (Test-Path -LiteralPath $_) })
        $bytes = 0; foreach ($f in $files) { $bytes += (Get-Item -LiteralPath $f).Length }
        if ($bytes -gt 17MB) {
            $attachNote = "`n`n（附件合計 {0:N1} MB，超過 Gmail 上限，這封沒附；請到桌機的資料夾拿檔案。）" -f ($bytes / 1MB)
            $files = @()
        }
    }
    if ($DryRun) { return "dry-run：附件 $($files.Count) 個（" + (($files | ForEach-Object { Split-Path $_ -Leaf }) -join "、") + "）$attachNote" }

    $cfg = Get-AlertConfig
    if (-not $cfg) { return "skipped（.env.local 沒有 ALERT_SMTP_USER / ALERT_SMTP_PASS）" }

    # Windows PowerShell 5.1 的 .NET Framework 預設不一定開 TLS 1.2，Gmail 要求 TLS 1.2
    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

    $msg = New-Object System.Net.Mail.MailMessage($cfg.ALERT_SMTP_USER, $cfg.ALERT_EMAIL_TO)
    $msg.Subject = "[kbs0830] $Subject"
    $msg.Body = "$Body$attachNote`n`n—— $env:COMPUTERNAME $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')"
    $msg.SubjectEncoding = [System.Text.Encoding]::UTF8
    $msg.BodyEncoding = [System.Text.Encoding]::UTF8

    foreach ($f in $files) { $msg.Attachments.Add((New-Object System.Net.Mail.Attachment($f))) }

    $smtp = New-Object System.Net.Mail.SmtpClient("smtp.gmail.com", 587)
    $smtp.EnableSsl = $true
    $smtp.Timeout = $(if ($files.Count -gt 0) { 120000 } else { 20000 })
    $smtp.Credentials = New-Object System.Net.NetworkCredential($cfg.ALERT_SMTP_USER, $cfg.ALERT_SMTP_PASS)
    try {
        $smtp.Send($msg)
        return "sent → $($cfg.ALERT_EMAIL_TO)"
    } catch {
        # 不能用 ??：watchdog/deploy 是 Windows PowerShell 5.1 跑的，沒有這個運算子
        $err = if ($_.Exception.InnerException) { $_.Exception.InnerException.Message } else { $_.Exception.Message }
        return "send failed：$err"
    } finally {
        $msg.Dispose(); $smtp.Dispose()
    }
}

# 告警信的「AI 推測原因」（2026-11-30）：把失敗內容的尾段丟給本機 Ollama，信裡多附 2～3 行白話——最可能原因、先查什麼。
# 為什麼：部署失敗信只有一長串 log，要自己從 postcss 逾時、記憶體、快取壞掉裡看出是哪種。模型只讀信裡已有的文字，不碰系統。
# 邊界：模型會猜錯，所以信裡明寫「AI 推測、可能有誤」；Ollama 沒開或 40 秒內沒回就整段略過，不影響寄信（告警比摘要重要）。
# 用小模型（預設 gemma3:4b，可用 OLLAMA_MODEL 換）：維運信不值得為它把 12B 載進 GPU、擠掉訪客的聊天。
function Get-AlertHint {
    param([Parameter(Mandatory)] [string]$Subject, [Parameter(Mandatory)] [string]$Body)
    if ($Body.Length -lt 200) { return $null }   # 太短的通知（恢復、提醒）沒什麼好分析
    try {
        $url = if ($env:OLLAMA_URL) { $env:OLLAMA_URL } else { "http://127.0.0.1:11434" }
        $model = if ($env:OLLAMA_MODEL) { $env:OLLAMA_MODEL } else { "gemma3:4b" }
        # 規則先判斷：已經在這個網站實際發生過的失敗類型，用固定說法最準，不問模型（2026-11-30 實測：4B 模型把「子程序逾時」猜成「快取壞掉」）
        if ($Body -match 'subprocess crashed|failed to receive message|deadline has elapsed|timeout while receiving') {
            return "【規則判斷】最可能原因：build 的子程序逾時（CPU 或記憶體被別的程式佔住，不是程式碼寫錯）。" + [Environment]::NewLine + "先查：有沒有別的 build、測試伺服器或 E2E 同時在跑（node scripts/test-server.js list），等它們結束再重新部署。"
        }
        if ($Body -match 'error TS[0-9]+|Type error:') {
            return "【規則判斷】最可能原因：型別／編譯錯誤。" + [Environment]::NewLine + "先查：log 裡的「檔名:行號」，在本機修好、tsc 過了再推。"
        }
        $tail = if ($Body.Length -gt 3000) { $Body.Substring($Body.Length - 3000) } else { $Body }
        $system = "你是自架網站（Next.js、Windows 桌機、Cloudflare Tunnel）的維運助手。下面是一封失敗通知的內容。請用繁體中文，最多三行：" +
            "第一行『最可能原因：…』，第二行『先查：…』。這個網站常見的失敗原因：" +
            "(1) build 的子程序逾時或被中止（出現 timeout、deadline、failed to receive message、subprocess crashed：通常是 CPU／記憶體被別的程式佔住，例如同時有別的 build 或測試伺服器）；" +
            "(2) Turbopack 或 .next 快取壞掉（出現 cache、corrupt、ENOENT）；(3) 型別或編譯錯誤（log 會有檔名:行號）；(4) 套件安裝失敗（pnpm、ERR_）；(5) 網路或外部服務暫時連不上。" +
            "只有內容裡的文字符合時才選用上面的原因；沒有證據就寫『從這段看不出原因』。不要編造指令、檔名或數字，不要重述整段內容。"
        $payload = @{
            model = $model; stream = $false; keep_alive = "5m"
            options = @{ temperature = 0.2; num_predict = 200; num_ctx = 4096 }
            messages = @(
                @{ role = "system"; content = $system },
                @{ role = "user"; content = "【標題】$Subject`n【內容】`n$tail" }
            )
        } | ConvertTo-Json -Depth 5
        # 一定要先轉成 UTF-8 位元組：5.1 的 Invoke-RestMethod 直接送字串會用系統碼頁，中文會變問號
        $bytes = [Text.Encoding]::UTF8.GetBytes($payload)
        # Invoke-RestMethod 在 5.1 對這個回應會直接丟例外（實測），改用 Invoke-WebRequest，並自己用 UTF-8 解碼（沒帶 charset 時 .Content 會用 Latin-1，中文變亂碼）
        $r = Invoke-WebRequest -Uri "$url/api/chat" -Method Post -Body $bytes -ContentType "application/json; charset=utf-8" -TimeoutSec 40 -UseBasicParsing
        $json = [Text.Encoding]::UTF8.GetString($r.RawContentStream.ToArray()) | ConvertFrom-Json
        $text = "$($json.message.content)".Trim()
        if ($text) { return "【AI 推測（本機模型，可能有誤，只當線索）】" + [Environment]::NewLine + $text }
    } catch { }
    return $null
}

# 出事時呼叫。同一個 Key 在 CooldownMinutes 內已經寄過就不再寄（0 = 每次都寄，例如部署失敗）。
function Send-Alert {
    param(
        [Parameter(Mandatory)] [string]$Key,
        [Parameter(Mandatory)] [string]$Subject,
        [Parameter(Mandatory)] [string]$Body,
        [int]$CooldownMinutes = 60
    )
    $stateFile = Join-Path $script:AlertStateDir "$Key.last"
    if ($CooldownMinutes -gt 0 -and (Test-Path $stateFile) -and
        (Get-Item $stateFile).LastWriteTime -gt (Get-Date).AddMinutes(-$CooldownMinutes)) {
        return "cooldown（$CooldownMinutes 分鐘內已通知過）"
    }
    # 失敗內容的白話推測（沒開 Ollama 或逾時就沒有這段）
    $hint = Get-AlertHint -Subject $Subject -Body $Body
    if ($hint) { $Body = "$Body`n`n$hint" }
    $result = Send-AlertMail -Subject $Subject -Body $Body
    if ($result -like "sent*") {
        New-Item -ItemType Directory -Path $script:AlertStateDir -Force | Out-Null
        Set-Content -Path $stateFile -Value (Get-Date -Format o)
    }
    return $result
}

# 恢復正常時呼叫：只有之前真的寄過這個 Key 的告警，才補一封「已恢復」，然後清掉狀態。
function Clear-Alert {
    param(
        [Parameter(Mandatory)] [string]$Key,
        [Parameter(Mandatory)] [string]$Subject,
        [string]$Body = "之前通知的問題已經恢復。"
    )
    $stateFile = Join-Path $script:AlertStateDir "$Key.last"
    if (-not (Test-Path $stateFile)) { return $null }
    $result = Send-AlertMail -Subject $Subject -Body $Body
    if ($result -like "sent*") { Remove-Item $stateFile -Force }
    return $result
}
