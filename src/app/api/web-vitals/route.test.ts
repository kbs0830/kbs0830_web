import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";

// route 的 GET 會呼叫 connection()（Cache Components）；測試直接呼叫、不在 Next 的請求範圍內，換成不做事
vi.mock("next/server", async (importOriginal) => ({ ...(await importOriginal<typeof import("next/server")>()), connection: async () => {} }));

// 隔離方式同 visitor-stats：每個測試用自己的暫存檔（WEB_VITALS_FILE）＋ resetModules
describe("web-vitals API route", () => {
  let vitalsFile: string;
  let targetsFile: string;

  beforeEach(() => {
    vitalsFile = path.join(os.tmpdir(), `web-vitals-test-${Date.now()}-${Math.random()}.json`);
    process.env.WEB_VITALS_FILE = vitalsFile;
    targetsFile = `${vitalsFile}.targets.json`;
    process.env.WEB_VITALS_TARGETS_FILE = targetsFile;
    vi.resetModules();
  });

  afterEach(() => {
    for (const f of [vitalsFile, targetsFile]) if (fs.existsSync(f)) fs.unlinkSync(f);
    delete process.env.WEB_VITALS_FILE;
    delete process.env.WEB_VITALS_TARGETS_FILE;
  });

  const post = (body: unknown, ua = "Mozilla/5.0", viaCloudflare = true, ip?: string) =>
    new NextRequest("http://localhost/api/web-vitals", {
      method: "POST",
      headers: { "user-agent": ua, ...(viaCloudflare && { "cf-ipcountry": "TW" }), ...(ip && { "cf-connecting-ip": ip }) }, // ip：灌很多筆的測試要換 IP，不然撞每 IP 頻率限制
      body: typeof body === "string" ? body : JSON.stringify(body),
    });

  it("沒經過 Cloudflare 的（本機測試、CI 的 E2E）不計入", async () => {
    const { POST, GET } = await import("./route");
    expect((await POST(post({ name: "LCP", value: 1000, page: "/" }, "Mozilla/5.0", false))).status).toBe(204);
    expect(await (await GET()).json()).toEqual({});
  });

  it("收下合法樣本，GET 回傳每頁每個指標的樣本數與 p75", async () => {
    const { POST, GET } = await import("./route");
    for (const value of [1000, 2000, 3000, 4000]) {
      expect((await POST(post({ name: "LCP", value, page: "/" }))).status).toBe(204);
    }
    await POST(post({ name: "CLS", value: 0.12345, page: "/projects/slug" }));

    const body = await (await GET()).json();
    expect(body["/"].LCP).toEqual({ n: 4, p75: 3000 });
    expect(body["/projects/slug"].CLS).toEqual({ n: 1, p75: 0.123 });
  });

  it("擋掉不認得的指標、不合理的數值、奇怪的路徑跟壞掉的 JSON", async () => {
    const { POST, GET } = await import("./route");
    const bad = [
      { name: "FID", value: 10, page: "/" },
      { name: "LCP", value: -1, page: "/" },
      { name: "LCP", value: 999_999, page: "/" },
      { name: "LCP", value: 1000, page: "/../../etc/passwd" },
      { name: "LCP", value: 1000, page: "/a/b/c" },
      { name: "LCP", value: 1000, page: "/a/b/slug/d" },
      "not json",
    ];
    for (const b of bad) expect((await POST(post(b))).status).toBe(400);
    expect(await (await GET()).json()).toEqual({});
  });

  it("三層的頁面（前端收成 /x/y/slug）收得進來", async () => {
    const { POST, GET } = await import("./route");
    expect((await POST(post({ name: "LCP", value: 1234, page: "/tools/airport-distance/slug" }))).status).toBe(204);
    expect(Object.keys(await (await GET()).json())).toContain("/tools/airport-distance/slug");
  });

  it("爬蟲／headless 瀏覽器的回報不計入", async () => {
    const { POST, GET } = await import("./route");
    await POST(post({ name: "LCP", value: 1000, page: "/" }, "Mozilla/5.0 HeadlessChrome/140"));
    await POST(post({ name: "LCP", value: 1000, page: "/" }, "Googlebot/2.1"));
    expect(await (await GET()).json()).toEqual({});
  });

  it("手機的樣本分開存（key 加 |m），桌機跟沒帶 device 的（舊版）照舊；TODO R2", async () => {
    const { POST, GET, mobileKey } = await import("./route");
    await POST(post({ name: "LCP", value: 4200, page: "/", device: "mobile" }));
    await POST(post({ name: "LCP", value: 1500, page: "/", device: "desktop" }));
    await POST(post({ name: "LCP", value: 1600, page: "/" }));
    const body = await (await GET()).json();
    expect(body[mobileKey("/")].LCP).toEqual({ n: 1, p75: 4200 });
    expect(body["/"].LCP.n).toBe(2);
  });

  it("站內換頁（nav: soft）、bfcache（nav: bfcache）分開存在 |s、|m|s、|b，只收 LCP／INP／CLS／FCP，不記 target（2026-12-01）", async () => {
    const { POST, GET } = await import("./route");
    expect((await POST(post({ name: "LCP", value: 320, page: "/radar", nav: "soft" }))).status).toBe(204);
    expect((await POST(post({ name: "INP", value: 48, page: "/radar", device: "mobile", nav: "soft", target: "button.x" }))).status).toBe(204);
    expect((await POST(post({ name: "FCP", value: 12, page: "/radar", nav: "bfcache" }))).status).toBe(204);
    expect((await POST(post({ name: "TTFB", value: 0, page: "/radar", nav: "soft" }))).status).toBe(400);
    expect((await POST(post({ name: "LCP", value: 1, page: "/radar", nav: "hard" }))).status).toBe(400);
    await POST(post({ name: "LCP", value: 1800, page: "/radar" }));
    const body = await (await GET()).json();
    expect(body["/radar|s"]).toEqual({ LCP: { n: 1, p75: 320 } });
    expect(body["/radar|m|s"]).toEqual({ INP: { n: 1, p75: 48 } });
    expect(body["/radar|b"]).toEqual({ FCP: { n: 1, p75: 12 } });
    expect(body["/radar"]).toEqual({ LCP: { n: 1, p75: 1800 } });
    expect(fs.existsSync(targetsFile)).toBe(false);
  });

  it("後台頁面（站長自己逛的）不計入；404 頁用 /404 這個 key", async () => {
    const { POST, GET } = await import("./route");
    for (const page of ["/admin", "/admin/todo"]) expect((await POST(post({ name: "LCP", value: 1000, page }))).status).toBe(204);
    await POST(post({ name: "LCP", value: 900, page: "/404" }));
    expect(Object.keys(await (await GET()).json())).toEqual(["/404"]);
  });

  it("key 總數有上限（2026-12-04 資安檢查）：滿了不收新頁面，已經有的 key 照收，檔案不會無限長大", async () => {
    const { POST, MAX_KEYS } = await import("./route");
    const { readVitals } = await import("@/features/stats/lib/web-vitals");
    // 先塞到只差一個：模擬有人用 /a1、/a2… 灌 key
    const seed = Object.fromEntries(Array.from({ length: MAX_KEYS - 1 }, (_, i) => [`/p${i}`, { LCP: [1000] }]));
    fs.writeFileSync(vitalsFile, JSON.stringify(seed));
    expect((await POST(post({ name: "LCP", value: 1, page: "/last-one" }))).status).toBe(204); // 第 MAX_KEYS 個，收
    expect((await POST(post({ name: "LCP", value: 1, page: "/one-too-many" }))).status).toBe(204); // 超過，丟掉
    expect((await POST(post({ name: "LCP", value: 1, page: "/one-too-many", device: "mobile" }))).status).toBe(204); // 加後綴也是新 key
    expect((await POST(post({ name: "LCP", value: 2, page: "/p0" }))).status).toBe(204); // 已有的 key 照收
    const v = readVitals();
    expect(Object.keys(v)).toHaveLength(MAX_KEYS);
    expect(v["/last-one"]).toBeDefined();
    expect(v["/one-too-many"]).toBeUndefined();
    expect(v["/p0"].LCP).toEqual([1000, 2]);
  });

  it("同一頁同一指標只留最近 200 筆", async () => {
    const { POST, GET } = await import("./route");
    for (let i = 0; i < 205; i++) await POST(post({ name: "TTFB", value: i, page: "/blog" }, undefined, undefined, `10.0.${i >> 8}.${i & 255}`));
    const body = await (await GET()).json();
    expect(body["/blog"].TTFB.n).toBe(200);
  });
  it("CLS／INP／LCP 帶的元素選擇器另外存（2026-11-30）；其他指標、怪字串不存，樣本本身照收", async () => {
    const { POST, GET } = await import("./route");
    const { readTargets } = await import("@/features/stats/lib/web-vitals");
    await POST(post({ name: "CLS", value: 0.25, page: "/blog", device: "mobile", target: "html>body>main>div.flex>img" }));
    await POST(post({ name: "INP", value: 312.6, page: "/", target: "button#theme" }));
    await POST(post({ name: "TTFB", value: 80, page: "/", target: "html" }));
    await POST(post({ name: "LCP", value: 2000, page: "/", target: "<script>" + "x".repeat(300) }));
    // 只收 WebVitals.tsx 組出來的格式：網址、空白、冒號、超過 5 層、一層超過兩個 class、大寫標籤、太長都不收（會進報表信，不讓人塞句子或網址）
    for (const target of ["a.http://evil.example", "div.click here", "div.sm:flex", "a>b>c>d>e>f", "div.a.b.c", "DIV.x", "div#a#b", "div.x".padEnd(201, "y")]) {
      await POST(post({ name: "CLS", value: 0.3, page: "/", target }));
    }
    await POST(post({ name: "LCP", value: 2200, page: "/", target: "ul>li.border-b.border-(--border)>a.group.grid>span.min-w-0>span.text-sm" }));
    await POST(post({ name: "LCP", value: 2100, page: "/", target: "\u0000bad" }));
    expect(readTargets()).toEqual({
      CLS: [["/blog", 0.25, "html>body>main>div.flex>img", 1]],
      INP: [["/", 313, "button#theme", 0]],
      LCP: [["/", 2200, "ul>li.border-b.border-(--border)>a.group.grid>span.min-w-0>span.text-sm", 0]],
    });
    const body = await (await GET()).json();
    expect(body["/"].LCP.n).toBe(3);
    expect(body["/"].CLS.n).toBe(8);
    expect(body["/"].TTFB.n).toBe(1);
  });

  it("元素樣本每個指標只留最近 300 筆", async () => {
    const { POST } = await import("./route");
    const { readTargets } = await import("@/features/stats/lib/web-vitals");
    for (let i = 0; i < 305; i++) await POST(post({ name: "INP", value: i, page: "/", target: `div.n${i}` }, undefined, undefined, `10.0.${i >> 8}.${i & 255}`));
    const list = readTargets().INP ?? [];
    expect(list).toHaveLength(300);
    expect(list[0][2]).toBe("div.n5");
  });

  it("topTargets：同一個元素合起來，超標次數多的排前面", async () => {
    const { topTargets } = await import("@/features/stats/lib/web-vitals");
    const top = topTargets({
      CLS: [
        ["/", 0.02, "a", 0], ["/", 0.03, "a", 0], ["/", 0.04, "a", 0],
        ["/blog", 0.3, "b", 1], ["/radar", 0.2, "b", 1],
      ],
      LCP: [],
    });
    expect(top).toEqual([
      { metric: "CLS", total: 5, rows: [
        { target: "b", n: 2, poor: 2, p75: 0.2, pages: ["/blog", "/radar"] },
        { target: "a", n: 3, poor: 0, p75: 0.03, pages: ["/"] },
      ] },
    ]);
  });
});
