import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { BFCACHE_PAGES, KEEP_NO_STORE, RELAXED, isBfcachePage, relaxedCacheControl } from "./bfcache-pages.js";

// 上一頁快取（bfcache）的白名單（2026-12-01，新技術第五輪 A1）：前門把這些頁的 no-store 換成 no-cache
const NEXT_NO_STORE = "private, no-cache, no-store, max-age=0, must-revalidate";
const html = { "content-type": "text/html; charset=utf-8", "cache-control": NEXT_NO_STORE };
const req = (url: string, headers: Record<string, string> = {}, method = "GET") => ({ method, url, headers });

describe("bfcache-pages", () => {
  it("白名單上的頁：200 的 HTML 換成 private, no-cache（Cloudflare 照樣不快取）", () => {
    expect(RELAXED).toMatch(/\bprivate\b/);
    expect(RELAXED).not.toMatch(/no-store/);
    for (const p of ["/radar", "/radar/", "/stats?x=1", "/en/colophon", "/tools/fukuoka-weather"]) {
      expect(relaxedCacheControl(req(p), 200, html)).toBe(RELAXED);
    }
    expect(relaxedCacheControl(req("/status", {}, "HEAD"), 200, html)).toBe(RELAXED);
  });

  it("其他情況都不動：後台、API、404、POST、RSC 請求、Markdown、本來就沒有 no-store、開關關掉", () => {
    expect(relaxedCacheControl(req("/admin"), 200, html)).toBeNull();
    expect(relaxedCacheControl(req("/admin/todo"), 200, html)).toBeNull();
    expect(relaxedCacheControl(req("/api/radar"), 200, { ...html, "content-type": "application/json" })).toBeNull();
    expect(relaxedCacheControl(req("/radar/zukan/x"), 200, html)).toBeNull();
    expect(relaxedCacheControl(req("/radar"), 404, html)).toBeNull();
    expect(relaxedCacheControl(req("/radar", {}, "POST"), 200, html)).toBeNull();
    expect(relaxedCacheControl(req("/radar", { rsc: "1" }), 200, html)).toBeNull();
    expect(relaxedCacheControl(req("/radar?_rsc=abc"), 200, html)).toBeNull();
    expect(relaxedCacheControl(req("/radar"), 200, { ...html, "content-type": "text/markdown; charset=utf-8" })).toBeNull();
    expect(relaxedCacheControl(req("/radar"), 200, { ...html, "cache-control": "s-maxage=31536000" })).toBeNull();
    process.env.KBS_BFCACHE = "0";
    try {
      expect(relaxedCacheControl(req("/radar"), 200, html)).toBeNull();
    } finally {
      delete process.env.KBS_BFCACHE;
    }
    expect(isBfcachePage("/radarx")).toBe(false);
  });

  it("每個 await connection() 的頁都要決定好：放進白名單，或是 KEEP_NO_STORE（後台）", () => {
    // 新增即時頁時這裡會失敗：公開、人人看到一樣的 → 加進 BFCACHE_PAGES；有個人資料／登入狀態 → KEEP_NO_STORE
    const app = path.join(process.cwd(), "src", "app");
    const pages: string[] = [];
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const f = path.join(dir, e.name);
        if (e.isDirectory()) walk(f);
        else if (e.name === "page.tsx" && fs.readFileSync(f, "utf8").includes("connection()")) {
          const route = "/" + path.relative(app, path.dirname(f)).split(path.sep).filter((s) => !/^\(.+\)$/.test(s)).join("/");
          pages.push(route === "/" ? "/" : route.replace(/\/$/, ""));
        }
      }
    };
    walk(app);
    expect(pages.length).toBeGreaterThan(5);
    const undecided = pages.filter((p) => !BFCACHE_PAGES.includes(p) && !KEEP_NO_STORE.some((k) => p === k || p.startsWith(k + "/")));
    expect(undecided).toEqual([]);
  });
});
