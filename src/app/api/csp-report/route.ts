import { NextRequest, NextResponse, connection } from "next/server";
import { readJsonForRewrite, writeJsonFile } from "@/shared/server/data-file";
import { clientIp, RateLimiter, readLimitedText } from "@/shared/server/request-guard";
import { cspKey, cspReportFile, parseCspReports, readCspCounts, trustedTypesSummary } from "@/features/ops/lib/csp-reports";

// Content-Security-Policy 先 report-only（TODO 點子，2026-11-09）：瀏覽器照常載入，只是把「如果正式開會被擋的東西」
// 回報到這裡。累積一陣子確認沒有誤擋，再把 next.config.ts 的 header 從 -Report-Only 改成正式的。
// 2026-11-09 正式開了之後，這裡收的是「真的被擋」的；2026-12-01 起 Report-Only 那條只剩 Trusted Types
// （require-trusted-types-for 'script'，新技術第五輪 C4），那幾筆記成「sink ← 程式檔」，後台 /admin/ops 看得到。
//
// 只存「被擋的指令 + 來源網域 + 頁面路徑 → 次數」，不存 IP、UA、完整網址（query string 可能有個資）、script-sample 的內容。
// 跟 /api/web-vitals 一樣只收經過 Cloudflare 的（有 cf-ipcountry），CI／本機測試不算。
// 看結果：curl https://kbs0830.com/api/csp-report
const MAX_KEYS = 300;
// 每 IP 每分鐘 30 筆（只在記憶體算；不設全站總額度）
const limit = new RateLimiter(60_000, 30);

export async function POST(req: NextRequest) {
  if (!req.headers.get("cf-ipcountry")) return new NextResponse(null, { status: 204 });
  if (limit.limited(clientIp(req))) return new NextResponse(null, { status: 429 });
  const text = await readLimitedText(req, 20_000);
  if (text === null) return new NextResponse(null, { status: 413 });

  let reports: ReturnType<typeof parseCspReports> = [];
  try {
    reports = parseCspReports(JSON.parse(text));
  } catch {
    return new NextResponse(null, { status: 400 });
  }

  // 同步 read-modify-write，理由同 /api/visitor-stats（單一 process、中間沒有 await）
  const cur = readJsonForRewrite<ReturnType<typeof readCspCounts>>(cspReportFile()); // 壞檔不能當成沒有再覆寫
  if (cur.skip) return new NextResponse(null, { status: 204 });
  const counts = cur.value ?? {};
  for (const r of reports) {
    const key = cspKey(r);
    if (counts[key] === undefined && Object.keys(counts).length >= MAX_KEYS) continue;
    counts[key] = (counts[key] ?? 0) + 1;
  }
  writeJsonFile(cspReportFile(), counts);
  return new NextResponse(null, { status: 204 });
}

export async function GET() {
  await connection(); // Cache Components：同步讀檔不算「即時」，不加這行 build 時會把當下的數字凍結（TODO C13）
  const counts = readCspCounts();
  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const tt = trustedTypesSummary(counts);
  return NextResponse.json({
    total: sorted.reduce((n, [, c]) => n + c, 0),
    reports: Object.fromEntries(sorted),
    trustedTypes: { total: tt.total, sources: Object.fromEntries(tt.entries), pages: tt.pages },
  });
}
