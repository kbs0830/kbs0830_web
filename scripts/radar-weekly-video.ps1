# 舊名稱：排程工作 kbs0830_RadarWeeklyVideo 指向這個檔（沒有管理員權限改不了排程），所以保留，轉呼叫 radar-shorts.ps1。
# 2026-12-03 起從「每週一支週報」改成「每 3 天一支、主題輪流換」，內容在 radar-shorts.ps1／radar-shorts.py。
# ⚠️ 有中文，存成 UTF-8 with BOM。
& (Join-Path $PSScriptRoot 'radar-shorts.ps1') @args
exit $LASTEXITCODE
