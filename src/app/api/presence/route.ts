import { NextResponse, connection } from "next/server";
import { isPresenceId, leave, presenceCount, touch } from "@/features/stats/lib/presence";
import { clientIp, RateLimiter, readLimitedJson } from "@/shared/server/request-guard";

// 「いま N 人」（TODO B4）：POST { id, leave? } 回報／離開，回 { count }。GET 只讀。
// 只收經過 Cloudflare 的請求（有 cf-ipcountry，跟訪客統計同規則）：本機測試、印履歷 PDF 的 headless 瀏覽器不算。

// 每 30 秒一次心跳：每 IP 每分鐘 20 次（多開幾個分頁也夠）；超過的這次不計入，照樣回目前人數（只在記憶體算；不設全站總額度）
const limit = new RateLimiter(60_000, 20);

const json = (count: number) => NextResponse.json({ count }, { headers: { "cache-control": "no-store" } });

export async function GET() {
  await connection(); // Cache Components：同步讀檔不算「即時」，不加這行 build 時會把當下的數字凍結（TODO C13）
  return json(presenceCount());
}

export async function POST(req: Request) {
  const body = ((await readLimitedJson(req, 200)) ?? {}) as { id?: unknown; leave?: unknown };
  if (req.headers.get("cf-ipcountry") && isPresenceId(body.id) && !limit.limited(clientIp(req))) {
    if (body.leave === true) leave(body.id);
    else touch(body.id);
  }
  return json(presenceCount());
}
