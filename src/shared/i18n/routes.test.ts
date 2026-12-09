/**
 * 英文、日文版登記跟實際路由一致（2026-12-07 工具頁登記檔整併）。
 *
 * shared/i18n/config.ts 的 HAS_ENGLISH／HAS_JAPANESE 會進 client（語言切換、選單），不能在執行時讀 src/app，所以照舊手寫正規表示式；
 * 這支在測試時掃 src/app/en、src/app/ja 的 page.tsx（動態路由用 generateStaticParams 展開），兩個方向都檢查：
 * 1. 有 /en/x 的頁面 → hasEnglish("/x") 要是 true（不然語言切換、hreflang、sitemap 都找不到它）
 * 2. hasEnglish("/x") 是 true 的中文頁 → 要有 /en/x 的頁面（不然切到英文會 404）
 * sitemap-coverage.test 也會間接擋到，這支的訊息直接講要改哪裡。
 */
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { EN_POSTS, hasEnglish, hasJapanese } from "@/shared/i18n/config";

const APP = path.resolve(import.meta.dirname, "../../app");

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = path.join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

/** 檔案 → 網址樣板（拿掉 (zh) 這種路由群組） */
const routeOf = (root: string, file: string) =>
  "/" + path.relative(root, path.dirname(file)).split(path.sep).filter((s) => s && !/^\(.+\)$/.test(s)).join("/");

async function expand(file: string, route: string): Promise<string[]> {
  if (!route.includes("[")) return [route];
  if (route.includes("[[...")) return [];
  const mod = (await import(/* @vite-ignore */ file)) as { generateStaticParams?: () => Promise<Record<string, string>[]> | Record<string, string>[] };
  if (typeof mod.generateStaticParams !== "function") return [];
  return (await mod.generateStaticParams()).map((p) => route.replace(/\[(\w+)\]/g, (_, k: string) => String(p[k])));
}

/** 這個資料夾底下公開的頁面網址（樣板展開後）；轉址、noindex、後台不算 */
async function pagesUnder(root: string): Promise<string[]> {
  const out: string[] = [];
  for (const file of walk(root).filter((f) => path.basename(f) === "page.tsx")) {
    const text = readFileSync(file, "utf8");
    if (/\b(permanentRedirect|redirect)\(/.test(text) || /index:\s*false|noindex/.test(text)) continue;
    for (const url of await expand(file, routeOf(root, file))) out.push(url === "/" ? "/" : url.replace(/\/$/, ""));
  }
  return out;
}

const TIMEOUT = 120_000;
// 只在 /en 或 /ja 底下才有的頁（沒有對應的中文頁，不歸 HAS_ENGLISH／HAS_JAPANESE 管）
const ONLY_LOCALE = [/^\/admin/, /^\/login/, /^\/demo/, /^\/api/];
const skip = (p: string) => ONLY_LOCALE.some((re) => re.test(p));

describe("英文、日文版登記跟 src/app/en、src/app/ja 一致", () => {
  it("每個英文頁都登記在 HAS_ENGLISH（或 EN_POSTS）", async () => {
    const en = (await pagesUnder(path.join(APP, "en"))).filter((p) => !skip(p));
    const missing = en.filter((p) => !hasEnglish(p));
    expect(missing, `這些英文頁沒登記，到 shared/i18n/config.ts 的 HAS_ENGLISH 加一條（文章加進 EN_POSTS）：\n${missing.join("\n")}`).toEqual([]);
  }, TIMEOUT);

  it("每個日文頁都登記在 HAS_JAPANESE", async () => {
    const ja = (await pagesUnder(path.join(APP, "ja"))).filter((p) => !skip(p));
    const missing = ja.filter((p) => !hasJapanese(p));
    expect(missing, `這些日文頁沒登記，到 shared/i18n/config.ts 的 HAS_JAPANESE 加一條：\n${missing.join("\n")}`).toEqual([]);
  }, TIMEOUT);

  it("登記有英文、日文版的中文頁，真的有那一頁", async () => {
    const zh = await pagesUnder(path.join(APP, "(zh)"));
    const en = new Set(await pagesUnder(path.join(APP, "en")));
    const ja = new Set(await pagesUnder(path.join(APP, "ja")));
    const noEn = zh.filter((p) => hasEnglish(p) && !en.has(p));
    const noJa = zh.filter((p) => hasJapanese(p) && !ja.has(p));
    expect(noEn, `HAS_ENGLISH 說有英文版、但 src/app/en 沒有這頁（切到英文會 404）：\n${noEn.join("\n")}`).toEqual([]);
    expect(noJa, `HAS_JAPANESE 說有日文版、但 src/app/ja 沒有這頁：\n${noJa.join("\n")}`).toEqual([]);
    expect(EN_POSTS.length).toBeGreaterThan(0);
  }, TIMEOUT);
});
