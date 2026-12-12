import { NextResponse, type NextRequest } from "next/server";
import { clientIp, RateLimiter, readLimitedJson } from "@/shared/server/request-guard";
import { addHeroReport, heroStatsFile, parseHeroReport, readHeroStats } from "@/features/stats/lib/hero-stats";
import { readJsonForRewrite, writeJsonFile } from "@/shared/server/data-file";
import { isBrowserUA } from "@scripts/lib/bot-patterns.js";
import { twDate } from "@scripts/lib/tw-time.js";

// 首頁 3D 背景版本回報（決策表 B13）。HeroBackground 每個工作階段送一次 { variant }，WebGPU 退回時另外送 { fallback }。
// 跟 /api/visitor-stats 同樣的過濾：沒經過 Cloudflare（本機、CI）、機器人 UA 都不記。
// read-modify-write 中間沒有 await（同步 fs、單一 process），不會互相蓋掉，理由同 visitor-stats。

// 每個工作階段只送一兩筆：每 IP 每分鐘 10 筆（只在記憶體算；不設全站總額度）
const limit = new RateLimiter(60_000, 10);

export async function POST(req: NextRequest) {
  const ua = req.headers.get("user-agent") || "";
  if (!req.headers.get("cf-ipcountry") || !isBrowserUA(ua)) return new NextResponse(null, { status: 204 });
  if (limit.limited(clientIp(req))) return new NextResponse(null, { status: 429 });
  const report = parseHeroReport(await readLimitedJson(req, 300));
  if (!report) return new NextResponse(null, { status: 204 });

  const cur = readJsonForRewrite<NonNullable<ReturnType<typeof readHeroStats>>>(heroStatsFile()); // 壞檔不能當成沒有再覆寫
  if (cur.skip) return new NextResponse(null, { status: 204 });
  writeJsonFile(heroStatsFile(), addHeroReport(cur.value, report, twDate()));
  return new NextResponse(null, { status: 204 });
}
