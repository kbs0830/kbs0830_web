' 放進使用者的 Startup 資料夾（%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup），取代 start-live-stream.bat。
' 用隱藏視窗（Run 的第二個參數 0）呼叫 scripts\start-live-stream.ps1，所以開機不會有黑色視窗。
Set sh = CreateObject("WScript.Shell")
repo = sh.ExpandEnvironmentStrings("%USERPROFILE%") & "\Desktop\kbs0830_web-master"
sh.Run "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File """ & repo & "\scripts\start-live-stream.ps1""", 0, False
