/**
 * sitemap 完整性（2026-12-02，使用者：「記得都要收錄到 sitemap 給 google search 搜尋到」）
 *
 * 1. 掃 src/app/(zh)、en、ja 底下所有 page.tsx → 對應公開網址（動態路由用各自的 generateStaticParams 展開）
 * 2. 每一個都要在 sitemap() 裡，除非列在 EXCLUDE（要寫理由）或頁面自己標了 noindex
 * 3. sitemap 裡每個網址都要有對應的頁面（不會 404），而且那頁不是 noindex、不是會轉址的頁面
 *
 * 新增頁面沒進 sitemap → 這支會紅，訊息會列出缺哪些網址。
 */
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import sitemap from "@/app/sitemap";
import { HIRE_ENABLED, SITE_URL } from "@/shared/site/site";

const APP = path.resolve(import.meta.dirname, "../../../app");

/** 不進 sitemap 的網址（前綴比對，要寫理由）。頁面自己標 noindex 的另外自動排除。 */
const EXCLUDE: { prefix: string; reason: string }[] = [
  { prefix: "/admin", reason: "站長後台，需登入，robots.txt 也擋" },
  { prefix: "/login", reason: "登入頁，不該被搜尋" },
  { prefix: "/demo", reason: "後台示範頁（假資料），不是內容" },
  { prefix: "/api", reason: "API 不是頁面" },
  ...(HIRE_ENABLED ? [] : [{ prefix: "/hire", reason: "HIRE_ENABLED 關閉時頁面回 404，sitemap 也不列（見 sitemap.ts）" }]),
];

/** 頁面自己標 noindex 的網址（前綴比對，要寫理由）。標了 noindex 但不在這份清單 → 測試失敗，避免「漏列的頁面」被 noindex 字樣蓋過去 */
const NOINDEX: { prefix: string; reason: string }[] = [
  { prefix: "/blog/tags", reason: "tag 頁內容是文章清單的重組，薄內容，2026-11-12 起 noindex" },
  { prefix: "/radar/cards", reason: "雷達截圖卡，給分享用的圖，不是內容頁" },
  { prefix: "/radar/live", reason: "直播畫面專用頁（OBS），不是給人搜尋的" },
  { prefix: "/reports", reason: "站長週報／月報，私人" },
  { prefix: "/credentials/", reason: "證照驗證頁（網址是隨機 ID，只給拿到連結的人），清單頁 /credentials 才是入口" },
  { prefix: "/radar-data", reason: "雷達 CSV 下載，只給 @nkust.edu.tw 的 Google 帳號（Cloudflare Access 後面，沒登入是 404），不是公開內容" },
];

type Found = { url: string; file: string; text: string };

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = path.join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

/** 檔案路徑 → 路由樣板（拿掉 (zh) 路由群組） */
function routeOf(file: string): string {
  const rel = path.relative(APP, path.dirname(file)).split(path.sep).filter((s) => !/^\(.+\)$/.test(s));
  return "/" + rel.join("/");
}

async function expand(file: string, route: string, text: string): Promise<string[]> {
  if (!route.includes("[")) return [route];
  // noindex 的動態路由（網址靠隨機 ID，例 /credentials/[id]）列不出所有網址，也不需要：照原樣當一筆，交給 NOINDEX 清單檢查
  if (!text.includes("generateStaticParams") && isNoindex(text)) return [route];
  const mod = (await import(/* @vite-ignore */ file)) as { generateStaticParams?: () => Promise<Record<string, string>[]> | Record<string, string>[] };
  if (typeof mod.generateStaticParams !== "function") throw new Error(`${file} 是動態路由但沒有 generateStaticParams，無法展開`);
  const params = await mod.generateStaticParams();
  return params.map((p) => route.replace(/\[(\w+)\]/g, (_, k: string) => encodeURI(String(p[k]))));
}

const pageFiles = ["(zh)", "en", "ja"].flatMap((g) => walk(path.join(APP, g)).filter((f) => path.basename(f) === "page.tsx"));

async function discover(): Promise<Found[]> {
  const out: Found[] = [];
  for (const file of pageFiles) {
    const text = readFileSync(file, "utf8");
    for (const url of await expand(file, routeOf(file), text)) out.push({ url: url === "/" ? "/" : url, file, text });
  }
  return out;
}

const isNoindex = (text: string) => /index:\s*false|noindex/.test(text);
const isRedirectPage = (text: string) => /\b(permanentRedirect|redirect)\(/.test(text);
const sitemapPaths = () => sitemap().map((e) => e.url.slice(SITE_URL.length) || "/");
const excluded = (url: string) => EXCLUDE.some((e) => url === e.prefix || url.startsWith(e.prefix + "/"));
/** 語言前綴去掉後的路徑，用來判斷 /en/admin 這類 */
const stripLocale = (u: string) => u.replace(/^\/(?:en|ja)(?=\/|$)/, "") || "/";

// 要載入每個動態路由頁面來呼叫 generateStaticParams，第一次轉譯較慢
const TIMEOUT = 120_000;
let discovered: Promise<Found[]> | undefined;
const discoverOnce = () => (discovered ??= discover());

describe("sitemap 完整性", () => {
  it("所有公開頁面都在 sitemap", async () => {
    const inMap = new Set(sitemapPaths().map((p) => (p === "/" ? "/" : p)));
    const missing = (await discoverOnce())
      .filter((f) => !excluded(stripLocale(f.url)) && !isNoindex(f.text) && !isRedirectPage(f.text))
      .filter((f) => !inMap.has(f.url))
      .map((f) => f.url);
    expect(missing, `沒進 sitemap 的頁面：\n${missing.join("\n")}`).toEqual([]);
  }, TIMEOUT);

  it("sitemap 裡每個網址都有頁面、不是 noindex、不會轉址", async () => {
    const found = await discoverOnce();
    const byUrl = new Map(found.map((f) => [f.url, f]));
    const bad: string[] = [];
    for (const p of sitemapPaths()) {
      const f = byUrl.get(p);
      if (!f) bad.push(`${p}：沒有對應的 page.tsx（會 404）`);
      else if (isNoindex(f.text)) bad.push(`${p}：頁面是 noindex`);
      else if (isRedirectPage(f.text)) bad.push(`${p}：頁面會轉址`);
    }
    expect(bad, bad.join("\n")).toEqual([]);
  }, TIMEOUT);

  it("標了 noindex 的頁面都在 NOINDEX 清單（有寫理由）", async () => {
    const unexpected = (await discoverOnce())
      .filter((f) => isNoindex(f.text) && !excluded(stripLocale(f.url)))
      .filter((f) => !NOINDEX.some((n) => stripLocale(f.url).startsWith(n.prefix)))
      .map((f) => f.url);
    expect(unexpected, `這些頁面標了 noindex 但不在 NOINDEX 清單：\n${unexpected.join("\n")}`).toEqual([]);
  }, TIMEOUT);

  it("sitemap 的網址不是 next.config 的轉址來源（不會 301／308）", async () => {
    const { default: config } = await import("../../../../next.config");
    const redirects = (await config.redirects?.()) ?? [];
    const sources = new Set(redirects.map((r) => r.source));
    const hit = sitemapPaths().filter((p) => sources.has(p));
    expect(hit, `sitemap 放了會轉址的網址：\n${hit.join("\n")}`).toEqual([]);
  }, TIMEOUT);

  it("sitemap 沒有重複網址、全是 https 正式網域", () => {
    const urls = sitemap().map((e) => e.url);
    expect(new Set(urls).size).toBe(urls.length);
    expect(urls.every((u) => u.startsWith(SITE_URL) && !u.endsWith("/") || u === SITE_URL + "/")).toBe(true);
  });
});
