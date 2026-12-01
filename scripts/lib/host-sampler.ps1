# 主機硬體紀錄的取樣器（2026-12-02，scripts/lib/host-health.js 開的常駐子行程）。
#
# 為什麼是「常駐」的 PowerShell：Windows PowerShell 一次啟動約 0.3～0.5 秒 CPU，每分鐘開一次太貴；
# 開一次、之後由 Node 從 stdin 送一行就取樣一次，每次只花幾毫秒。stdin 關掉（前門結束）就自己結束，不會留孤兒行程。
#
# 每收到一行：
#   s  → 取樣一次
#   h  → 取樣＋磁碟健康（Get-PhysicalDisk 的 HealthStatus，一般權限讀得到；每小時一次就好）
# 輸出（一行一筆，tab 分隔，最後一行 E）：
#   M <commitTotal bytes> <commitLimit bytes> <physTotal bytes> <physAvail bytes>
#   D <磁碟代號> <忙碌 %（跟上一次取樣之間的平均）> <磁碟編號>
#   P <pid> <名稱> <累計 CPU 100ns> <私人工作集 bytes>        ← 只有名稱，不讀命令列（避免帶到金鑰、路徑）
#   H <型號> <HDD/SSD> <HealthStatus> <磁碟編號>
#   S <這個取樣器自己累計用了多少 CPU 毫秒>
#   E
# 讀不到的東西（要管理員權限）：CPU 溫度（ACPI thermal zone 只有固定值）、SMART 細項（Get-StorageReliabilityCounter 拒絕存取）。
# ⚠️ Windows PowerShell 5.1 跑：不能用 ??、?.、三元運算子；有中文要存 UTF-8 with BOM

$ErrorActionPreference = "Stop"

Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
using System.Text;

public static class KbsHostProbe {
    [DllImport("ntdll.dll")]
    static extern int NtQuerySystemInformation(int cls, IntPtr buf, int len, out int ret);

    [StructLayout(LayoutKind.Sequential)]
    struct PERF_INFO {
        public int cb; public IntPtr CommitTotal; public IntPtr CommitLimit; public IntPtr CommitPeak;
        public IntPtr PhysicalTotal; public IntPtr PhysicalAvailable; public IntPtr SystemCache;
        public IntPtr KernelTotal; public IntPtr KernelPaged; public IntPtr KernelNonpaged; public IntPtr PageSize;
        public int HandleCount; public int ProcessCount; public int ThreadCount;
    }
    [DllImport("psapi.dll", SetLastError = true)]
    static extern bool GetPerformanceInfo(out PERF_INFO info, int size);

    static IntPtr buf = IntPtr.Zero;
    static int bufLen = 0;

    // SYSTEM_PROCESS_INFORMATION（x64）：一次系統呼叫拿到全部行程的名稱、CPU 時間、記憶體，不用逐一 OpenProcess（工作管理員也是這樣讀）
    public static string Procs() {
        if (IntPtr.Size != 8) return "";
        int ret;
        if (bufLen == 0) { bufLen = 1 << 20; buf = Marshal.AllocHGlobal(bufLen); }
        int st;
        while ((st = NtQuerySystemInformation(5, buf, bufLen, out ret)) == unchecked((int)0xC0000004)) {
            Marshal.FreeHGlobal(buf);
            bufLen = Math.Max(bufLen * 2, ret + 65536);
            buf = Marshal.AllocHGlobal(bufLen);
        }
        if (st != 0) return "";
        StringBuilder sb = new StringBuilder(32768);
        long off = 0;
        while (true) {
            IntPtr p = new IntPtr(buf.ToInt64() + off);
            int next = Marshal.ReadInt32(p, 0);
            long privWs = Marshal.ReadInt64(p, 8);
            long user = Marshal.ReadInt64(p, 40);
            long kernel = Marshal.ReadInt64(p, 48);
            int nameLen = Marshal.ReadInt16(p, 56) & 0xFFFF;
            IntPtr namePtr = Marshal.ReadIntPtr(p, 64);
            long pid = Marshal.ReadInt64(p, 80);
            string name = (namePtr == IntPtr.Zero || nameLen == 0) ? (pid == 0 ? "Idle" : "System") : Marshal.PtrToStringUni(namePtr, nameLen / 2);
            sb.Append("P\t").Append(pid).Append('\t').Append(name.Replace('\t', ' ')).Append('\t')
              .Append(user + kernel).Append('\t').Append(privWs).Append('\n');
            if (next == 0) break;
            off += next;
        }
        return sb.ToString();
    }

    public static string Mem() {
        PERF_INFO i;
        if (!GetPerformanceInfo(out i, Marshal.SizeOf(typeof(PERF_INFO)))) return "";
        long ps = i.PageSize.ToInt64();
        return "M\t" + (i.CommitTotal.ToInt64() * ps) + "\t" + (i.CommitLimit.ToInt64() * ps) + "\t" +
            (i.PhysicalTotal.ToInt64() * ps) + "\t" + (i.PhysicalAvailable.ToInt64() * ps) + "\n";
    }
}
"@

# 磁碟忙碌程度：PhysicalDisk 的 % Idle Time。PerformanceCounter 物件留著重複讀，NextValue() 回的是「跟上一次讀之間」的平均，
# 每分鐘讀一次＝這一分鐘的平均（不是取樣那一瞬間）。實例名稱像 "0 C:"、"1 D: E:"
$diskCounters = @()
try {
    $cat = New-Object System.Diagnostics.PerformanceCounterCategory("PhysicalDisk")
    foreach ($inst in $cat.GetInstanceNames()) {
        if ($inst -eq "_Total") { continue }
        $letters = [regex]::Matches($inst, "[A-Z]:") | ForEach-Object { $_.Value }
        if (-not $letters) { continue }
        $c = New-Object System.Diagnostics.PerformanceCounter("PhysicalDisk", "% Idle Time", $inst, $true)
        [void]$c.NextValue()
        $diskCounters += [pscustomobject]@{ Letters = @($letters); Counter = $c; Num = ($inst -split " ")[0] }
    }
} catch { }

$me = [System.Diagnostics.Process]::GetCurrentProcess()
$out = [Console]::Out

while ($null -ne ($line = [Console]::In.ReadLine())) {
    $sb = New-Object System.Text.StringBuilder
    try { [void]$sb.Append([KbsHostProbe]::Mem()) } catch { }
    foreach ($d in $diskCounters) {
        try {
            $busy = [Math]::Round([Math]::Min(100, [Math]::Max(0, 100 - $d.Counter.NextValue())), 1)
            foreach ($l in $d.Letters) { [void]$sb.Append("D`t$l`t$busy`t$($d.Num)`n") }
        } catch { }
    }
    try { [void]$sb.Append([KbsHostProbe]::Procs()) } catch { }
    if ($line.Trim() -eq "h") {
        try {
            foreach ($pd in (Get-PhysicalDisk)) {
                [void]$sb.Append("H`t$($pd.FriendlyName)`t$($pd.MediaType)`t$($pd.HealthStatus)`t$($pd.DeviceId)`n")
            }
        } catch { }
    }
    $me.Refresh()
    [void]$sb.Append("S`t$([Math]::Round($me.TotalProcessorTime.TotalMilliseconds))`nE`n")
    $out.Write($sb.ToString())
    $out.Flush()
}
