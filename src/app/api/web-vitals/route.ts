import { NextRequest, NextResponse, connection } from "next/server";
import { readJsonForRewrite, writeJsonFile } from "@/shared/server/data-file";
import { clientIp, RateLimiter, readLimitedJson } from "@/shared/server/request-guard";
import { KEEP_TARGETS, NAV_METRICS, isAttributed, p75, readVitals, targetsFile, vitalsFile, vitalsKey, type Vitals, type VitalsTargets } from "@/features/stats/lib/web-vitals";
import { isVitalsNav } from "@/features/stats/lib/vitals-nav";
import { isValidTarget } from "@/features/stats/lib/vitals-target";
import { isBrowserUA } from "@scripts/lib/bot-patterns.js";

// 真實訪客的 Core Web Vitals（WebVitals.tsx 用 sendBeacon 回報）。用來回答「首頁 LCP 要不要
// 為了分數縮短 Hero 進場動畫」這類問題——Lighthouse 是模擬值，這裡是訪客實際的體驗。
// 只存「指標名稱＋頁面路徑＋數值」，不存 IP、UA 或任何能識別人的東西（同 visitor-stats）。
// 檔案路徑、同步 read-modify-write 的理由都跟 api/visitor-stats/route.ts 一樣。
// 每 IP 每分鐘 60 筆（健檢 §5.4：一個真人換幾頁頂多十幾筆）；只在記憶體算，不設全站總額度（免得少數 IP 把額度用完鎖死真訪客）
const limit = new RateLimiter(60_000, 60);
const METRICS = new Set(["LCP", "INP", "CLS", "FCP", "TTFB"]);
// 每個「頁面 × 指標」只留最近幾筆，檔案不會無限長大；算 p75 這樣就夠
const KEEP = 200;
// 「頁面 × 裝置 × 換頁方式」的 key 總數上限（2026-12-04 資安檢查）：PATH_PATTERN 只管形狀，/a1、/a2… 每個都合格，
// 沒有上限的話一個偽裝成瀏覽器的腳本就能無限灌 key，檔案越長越大、每個請求都要整檔讀＋寫，最後拖垮事件迴圈。
// 實際約 104 頁 × 最多 6 種後綴（2026-12-04 正式站 199 個 key），上限留 5 倍以上；滿了新 key 不收、已有的 key 照收
export const MAX_KEYS = 1500;
// 只收站上真的有的路徑形狀，擋掉亂打的字串把檔案灌爆。第三層只收字面上的 "slug"（2026-11-29）：
// /tools/airport-distance/tpe-nrt、/blog/tags/隱私 這種三層的頁面，前端統一記成 /tools/airport-distance/slug；
// 之前一律 400，42 頁的速度資料全丟、每個訪客 console 還多一行紅字
const PATH_PATTERN = /^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+(?:\/slug)?)?)?$/;
// 「是哪個元素造成的」（2026-11-30）：格式跟檢查在 features/stats/lib/vitals-target.ts（前端組、這裡驗，同一份）；不合格的忽略、樣本本身照收
// 手機的樣本存在「頁面|m」這個 key（桌機、舊資料沒有後綴），讀的地方用 mobileKey() 取（TODO R2）
export const mobileKey = (page: string) => vitalsKey(page, true);
// 站內換頁（nav: "soft"）、從上一頁快取回來（nav: "bfcache"）（2026-12-01）：只收 LCP／INP／CLS／FCP，存在「頁面|s」「頁面|m|b」這種 key，
// 跟第一次載入的樣本分開（features/stats/lib/web-vitals.ts 的 vitalsKey）。nav 是其他值一律 400


// GET：每頁每個指標的樣本數跟 p75（Google 判斷 Core Web Vitals 及格與否用的就是 p75）
export async function GET() {
  await connection(); // Cache Components：同步讀檔不算「即時」，不加這行 build 時會把當下的數字凍結（TODO C13）
  const vitals = readVitals();
  const summary = Object.fromEntries(
    Object.entries(vitals).map(([page, metrics]) => [
      page,
      Object.fromEntries(Object.entries(metrics).map(([name, values]) => [name, { n: values.length, p75: p75(values) }])),
    ])
  );
  return NextResponse.json(summary);
}

export async function POST(req: NextRequest) {
  // 只收從 Cloudflare 進來的（真實訪客一定經過 Tunnel，cf-ipcountry 是 Cloudflare edge 加的）。
  // 本機測試、CI 的 E2E 直接打 localhost，沒有這個 header——2026-11-04 上線幾分鐘就被 E2E 灌了
  // 40 幾筆（Playwright 的 Desktop Chrome UA 不含 headless，UA 過濾擋不到）
  if (!req.headers.get("cf-ipcountry") || !isBrowserUA(req.headers.get("user-agent") || "")) {
    return new NextResponse(null, { status: 204 });
  }

  if (limit.limited(clientIp(req))) return new NextResponse(null, { status: 429 });
  const body = await readLimitedJson(req, 1000);
  if (body === undefined) return new NextResponse(null, { status: 400 });
  const { name, value, page, device, target, nav } = (body ?? {}) as Record<string, unknown>;
  if (nav !== undefined && !isVitalsNav(nav)) return new NextResponse(null, { status: 400 });
  if (
    typeof name !== "string" || !METRICS.has(name) || (nav !== undefined && !NAV_METRICS.has(name)) ||
    typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 60_000 ||
    typeof page !== "string" || !PATH_PATTERN.test(page)
  ) {
    return new NextResponse(null, { status: 400 });
  }
  // 站長自己逛後台的不算（2026-11-27：/admin 的樣本佔了好幾頁，跟訪客的混在一起沒意義）
  if (page === "/admin" || page.startsWith("/admin/")) return new NextResponse(null, { status: 204 });
  const key = vitalsKey(page, device === "mobile", nav);

  // await 都在上面；從這裡開始到寫檔是同步的，不會跟其他 request 交錯（見 visitor-stats）
  const cur = readJsonForRewrite<Vitals>(vitalsFile()); // 壞檔不能當成空的再覆寫（已改名保留並記 log）
  if (cur.skip) return new NextResponse(null, { status: 204 });
  const vitals = cur.value ?? {};
  if (!(key in vitals) && Object.keys(vitals).length >= MAX_KEYS) return new NextResponse(null, { status: 204 });
  const values = ((vitals[key] ??= {})[name] ??= []);
  const rounded = name === "CLS" ? Math.round(value * 1000) / 1000 : Math.round(value);
  values.push(rounded);
  if (values.length > KEEP) values.splice(0, values.length - KEEP);

  writeJsonFile(vitalsFile(), vitals); // 寫檔失敗就算了，少一筆樣本不影響什麼

  // 是哪個元素造成的：只記第一次載入的（站內換頁、bfcache 前端不送 target）
  if (nav === undefined && isAttributed(name) && isValidTarget(target)) {
    const t = readJsonForRewrite<VitalsTargets>(targetsFile());
    if (t.skip) return new NextResponse(null, { status: 204 });
    const targets = t.value ?? {};
    const list = (targets[name] ??= []);
    list.push([page, rounded, target, device === "mobile" ? 1 : 0]);
    if (list.length > KEEP_TARGETS) list.splice(0, list.length - KEEP_TARGETS);
    writeJsonFile(targetsFile(), targets);
  }
  return new NextResponse(null, { status: 204 });
}
