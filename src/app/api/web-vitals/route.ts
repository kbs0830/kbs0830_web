import { NextRequest, NextResponse, connection } from "next/server";
import { writeJsonFile } from "@/lib/data-file";
import { readLimitedJson } from "@/lib/api/request-guard";
import { KEEP_TARGETS, isAttributed, p75, readTargets, readVitals, targetsFile, vitalsFile } from "@/lib/stats/web-vitals";
import { isBrowserUA } from "../../../../scripts/lib/bot-patterns.js";

// 真實訪客的 Core Web Vitals（WebVitals.tsx 用 sendBeacon 回報）。用來回答「首頁 LCP 要不要
// 為了分數縮短 Hero 進場動畫」這類問題——Lighthouse 是模擬值，這裡是訪客實際的體驗。
// 只存「指標名稱＋頁面路徑＋數值」，不存 IP、UA 或任何能識別人的東西（同 visitor-stats）。
// 檔案路徑、同步 read-modify-write 的理由都跟 api/visitor-stats/route.ts 一樣。
const METRICS = new Set(["LCP", "INP", "CLS", "FCP", "TTFB"]);
// 每個「頁面 × 指標」只留最近幾筆，檔案不會無限長大；算 p75 這樣就夠
const KEEP = 200;
// 只收站上真的有的路徑形狀，擋掉亂打的字串把檔案灌爆。第三層只收字面上的 "slug"（2026-11-29）：
// /tools/airport-distance/tpe-nrt、/blog/tags/隱私 這種三層的頁面，前端統一記成 /tools/airport-distance/slug；
// 之前一律 400，42 頁的速度資料全丟、每個訪客 console 還多一行紅字
const PATH_PATTERN = /^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+(?:\/slug)?)?)?$/;
// 「是哪個元素造成的」（2026-11-30）：WebVitals.tsx 組的 CSS 選擇器，例如 main>section.mx-auto>img。
// 只收那個格式：最多 5 層「標籤＋#id 或最多兩個 .class」用 > 串起來，名字只有英數字、_、-、括號，最長 200 字；
// 不合格的忽略、樣本本身照收。選擇器會進站長報表跟報表信，第一版收任何可見 ASCII，安全檢查指出可以塞網址、句子進去（同日改）
const PART = String.raw`[a-z][a-z0-9-]*(?:#[\w()-]+|(?:\.[\w()-]+){0,2})`;
const TARGET_PATTERN = new RegExp(String.raw`^${PART}(?:>${PART}){0,4}$`);
// 手機的樣本存在「頁面|m」這個 key（桌機、舊資料沒有後綴），讀的地方用 mobileKey() 取（TODO R2）
export const mobileKey = (page: string) => `${page}|m`;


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

  const body = await readLimitedJson(req, 1000);
  if (body === undefined) return new NextResponse(null, { status: 400 });
  const { name, value, page, device, target } = (body ?? {}) as Record<string, unknown>;
  if (
    typeof name !== "string" || !METRICS.has(name) ||
    typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 60_000 ||
    typeof page !== "string" || !PATH_PATTERN.test(page)
  ) {
    return new NextResponse(null, { status: 400 });
  }
  // 站長自己逛後台的不算（2026-11-27：/admin 的樣本佔了好幾頁，跟訪客的混在一起沒意義）
  if (page === "/admin" || page.startsWith("/admin/")) return new NextResponse(null, { status: 204 });
  const key = device === "mobile" ? mobileKey(page) : page;

  // await 都在上面；從這裡開始到寫檔是同步的，不會跟其他 request 交錯（見 visitor-stats）
  const vitals = readVitals();
  const values = ((vitals[key] ??= {})[name] ??= []);
  const rounded = name === "CLS" ? Math.round(value * 1000) / 1000 : Math.round(value);
  values.push(rounded);
  if (values.length > KEEP) values.splice(0, values.length - KEEP);

  writeJsonFile(vitalsFile(), vitals); // 寫檔失敗就算了，少一筆樣本不影響什麼

  if (isAttributed(name) && typeof target === "string" && target.length <= 200 && TARGET_PATTERN.test(target)) {
    const targets = readTargets();
    const list = (targets[name] ??= []);
    list.push([page, rounded, target, device === "mobile" ? 1 : 0]);
    if (list.length > KEEP_TARGETS) list.splice(0, list.length - KEEP_TARGETS);
    writeJsonFile(targetsFile(), targets);
  }
  return new NextResponse(null, { status: 204 });
}
