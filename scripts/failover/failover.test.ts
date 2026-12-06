// A2 備援 Worker 的測試：純函式＋假原站／假 Pages 的整合（全部本機、不碰 Cloudflare）。
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import * as core from "./core.mjs";
import { startOriginSim, startPagesSim, makeSimHandler } from "./simulate.mjs";
import { buildBundle, isExcludedRoute, routeToFile, selectRoutes } from "./build-bundle.mjs";

const BASE = "https://kbs0830.com";

describe("純函式", () => {
  it("isOriginFailure／isOriginDown", () => {
    expect(core.isOriginFailure(530)).toBe(true);
    expect(core.isOriginFailure(500)).toBe(true);
    expect(core.isOriginFailure(404)).toBe(false);
    expect(core.isOriginFailure(200)).toBe(false);
    expect(core.isOriginDown(530)).toBe(true);
    expect(core.isOriginDown(522)).toBe(true);
    expect(core.isOriginDown(503)).toBe(true);
    expect(core.isOriginDown(500)).toBe(false); // 單頁程式錯誤不算整台掛掉
  });

  it("classify", () => {
    const h = (o: Record<string, string> = {}) => new Headers(o);
    expect(core.classify("GET", BASE + "/blog", h())).toBe("page");
    expect(core.classify("GET", BASE + "/", h())).toBe("page");
    expect(core.classify("HEAD", BASE + "/en/tools/jpy", h())).toBe("page");
    expect(core.classify("GET", BASE + "/_next/static/chunks/a.js", h())).toBe("asset");
    expect(core.classify("GET", BASE + "/favicon.ico", h())).toBe("asset");
    expect(core.classify("GET", BASE + "/blog?_rsc=x", h())).toBe("rsc");
    expect(core.classify("GET", BASE + "/blog", h({ rsc: "1" }))).toBe("rsc");
    expect(core.classify("POST", BASE + "/api/web-vitals", h())).toBe("beacon");
    expect(core.classify("POST", BASE + "/api/chat", h())).toBe("other");
    expect(core.classify("GET", BASE + "/api/weather", h())).toBe("api");
    expect(core.classify("GET", BASE + "/admin/todo", h())).toBe("api");
    expect(core.classify("GET", BASE + "/mcp", h())).toBe("api");
  });

  it("backupPath／langOf", () => {
    expect(core.backupPath("/")).toBe("/");
    expect(core.backupPath("/blog/")).toBe("/blog");
    expect(core.backupPath("/en/")).toBe("/en");
    // SSRF：開頭多個斜線不能變成 protocol-relative URL
    for (const evil of ["//evil.com/x", "///evil.com", "/.//evil.com/x", new URL("https://kbs0830.com//evil.com/x").pathname, new URL("https://kbs0830.com/.//evil.com").pathname]) {
      const p = core.backupPath(evil);
      expect(p.startsWith("//"), evil).toBe(false);
      expect(new URL(p, "https://backup.pages.dev").origin, evil).toBe("https://backup.pages.dev");
    }
    expect(core.langOf("/en")).toBe("en");
    expect(core.langOf("/en/blog")).toBe("en");
    expect(core.langOf("/ja/tools/jpy")).toBe("ja");
    expect(core.langOf("/engine")).toBe("zh"); // 不是 /en 前綴
    expect(core.langOf("/blog")).toBe("zh");
  });

  it("injectFailover：塞在 </head> 前、不動 body／html；沒有 </head> 就原樣", () => {
    const html = '<!doctype html><html lang="zh-Hant"><head><title>x</title></head><body><div id="r">hi</div></body></html>';
    const out = core.injectFailover(html, "en");
    expect(out).toContain('<style id="kbs-failover-css">');
    expect(out).toContain(core.BANNER_TEXT.en);
    expect(out.indexOf("kbs-failover-css")).toBeLessThan(out.indexOf("</head>"));
    expect(out).toContain('<body><div id="r">hi</div></body>'); // body 不能多節點（React hydration 會清掉）
    expect(out).not.toContain("<html data-failover"); // 也不改 <html> 屬性
    expect(core.injectFailover("<p>no head</p>", "zh")).toBe("<p>no head</p>");
  });

  it("備援 CSP 跟 next.config.ts 的網域一致（外部網域一個都不能少）", () => {
    const cfg = fs.readFileSync(path.join(import.meta.dirname, "../../next.config.ts"), "utf8");
    const fn = cfg.slice(cfg.indexOf("function contentSecurityPolicy"), cfg.indexOf("const securityHeaders"));
    const hosts = [...fn.matchAll(/https:\/\/[a-z0-9.-]+/g)].map((m) => m[0]).filter((h) => !h.includes("giscus"));
    expect(hosts.length).toBeGreaterThan(3);
    for (const h of hosts) expect(core.SECURITY_HEADERS["Content-Security-Policy"], h).toContain(h);
  });

  it("斷路器：時間到才放行", () => {
    const b = core.createBreaker(1000);
    expect(b.isOpen(0)).toBe(false);
    b.trip(100);
    expect(b.isOpen(500)).toBe(true);
    expect(b.isOpen(1100)).toBe(false);
    b.trip(2000);
    b.reset();
    expect(b.isOpen(2001)).toBe(false);
  });
});

describe("handler（假原站＋假 Pages）", () => {
  let dir: string;
  let origin: Awaited<ReturnType<typeof startOriginSim>>;
  let pages: Awaited<ReturnType<typeof startPagesSim>>;
  let clock = 1_000_000;
  let call: ReturnType<typeof makeSimHandler>;

  beforeAll(async () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "failover-test-"));
    fs.mkdirSync(path.join(dir, "_next/static"), { recursive: true });
    const page = (t: string) => `<!doctype html><html><head><title>${t}</title></head><body><main>${t}</main></body></html>`;
    fs.writeFileSync(path.join(dir, "index.html"), page("BACKUP-HOME"));
    fs.writeFileSync(path.join(dir, "blog.html"), page("BACKUP-BLOG"));
    fs.writeFileSync(path.join(dir, "404.html"), page("NOT-FOUND"));
    fs.writeFileSync(path.join(dir, "failover-miss.html"), page("MISS-PAGE"));
    fs.writeFileSync(path.join(dir, "_next/static/a.js"), "console.log(1)");
    fs.writeFileSync(path.join(dir, "favicon.ico"), "ico");
    origin = await startOriginSim();
    pages = await startPagesSim(dir);
    call = makeSimHandler({ originUrl: origin.url, pagesUrl: pages.url, now: () => clock, originTimeoutMs: 300 });
  });
  afterAll(async () => {
    await origin.close();
    await pages.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const reset = (mode: string) => {
    origin.state.mode = mode;
    clock += 60_000; // 讓斷路器過期，每個測試互不影響
  };

  it("原站正常：原封不動、沒有 X-Failover", async () => {
    reset("ok");
    const res = await call(BASE + "/blog");
    expect(res.status).toBe(200);
    expect(res.headers.get("x-failover")).toBeNull();
    expect(await res.text()).toContain("ORIGIN /blog");
  });

  it("Tunnel 斷線（530）：給備份＋X-Failover＋橫幅＋no-store＋安全標頭", async () => {
    reset("530");
    const res = await call(BASE + "/blog");
    const body = await res.text();
    expect(res.status).toBe(200);
    expect(res.headers.get("x-failover")).toBe("1");
    expect(res.headers.get("x-failover-reason")).toBe("530");
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("content-security-policy")).toContain("default-src 'self'");
    expect(body).toContain("BACKUP-BLOG");
    expect(body).toContain("kbs-failover-css");
  });

  it("維修頁 503 也改給備份；單頁 500 備援那一頁但不開斷路器", async () => {
    reset("503");
    expect((await call(BASE + "/")).headers.get("x-failover-reason")).toBe("503");
    reset("500");
    await call(BASE + "/blog");
    const hits = origin.state.hits;
    await call(BASE + "/blog");
    expect(origin.state.hits).toBe(hits + 1); // 500 不開斷路器：下一個請求還是會問原站
  });

  it("原站逾時／連線重設：給備份，之後斷路器開著不再問原站，時間到再探", async () => {
    reset("hang");
    const t = Date.now();
    const r1 = await call(BASE + "/");
    expect(Date.now() - t).toBeGreaterThanOrEqual(250);
    expect(r1.headers.get("x-failover-reason")).toBe("unreachable");
    const hits = origin.state.hits;
    const r2 = await call(BASE + "/blog");
    expect(r2.headers.get("x-failover-reason")).toBe("breaker");
    expect(origin.state.hits).toBe(hits); // 沒有再問原站
    origin.state.mode = "ok";
    clock += 16_000; // 過了 15 秒：放一個請求去探，原站好了就恢復正常
    const r3 = await call(BASE + "/blog");
    expect(r3.headers.get("x-failover")).toBeNull();
    reset("reset");
    expect((await call(BASE + "/")).headers.get("x-failover-reason")).toBe("unreachable");
  });

  it("備份沒有的頁面：503＋Retry-After＋noindex＋說明頁（不假裝 200）", async () => {
    reset("530");
    const res = await call(BASE + "/radar");
    expect(res.status).toBe(503);
    expect(res.headers.get("retry-after")).toBe("300");
    expect(res.headers.get("x-robots-tag")).toBe("noindex");
    expect(await res.text()).toContain("MISS-PAGE");
  });

  it("靜態檔：備份有就給（_next/static 長快取）、沒有就 404", async () => {
    reset("530");
    const js = await call(BASE + "/_next/static/a.js");
    expect(js.status).toBe(200);
    expect(js.headers.get("cache-control")).toContain("immutable");
    expect((await call(BASE + "/_next/static/none.js")).status).toBe(404);
    expect((await call(BASE + "/favicon.ico")).status).toBe(200);
  });

  it("客戶端換頁（RSC）503、上報 POST 204、API 乾淨的 503 JSON", async () => {
    reset("530");
    expect((await call(BASE + "/blog?_rsc=abc", { headers: { rsc: "1" } })).status).toBe(503);
    const beacon = await call(BASE + "/api/web-vitals", { method: "POST", body: "{}" });
    expect(beacon.status).toBe(204);
    expect(beacon.headers.get("x-failover")).toBe("1");
    // 斷路器已開（上面那次 530 觸發）：API 回乾淨的 503 JSON
    const api = await call(BASE + "/api/weather");
    expect(api.status).toBe(503);
    expect((await api.json()).error).toBe("failover");
  });

  it("API／非 GET：原站剛掛（斷路器還沒開）時原樣回傳原站的錯誤，不遮掉真實狀況", async () => {
    reset("530");
    const api = await call(BASE + "/api/weather");
    expect(api.status).toBe(530);
    expect(api.headers.get("x-failover")).toBeNull();
    reset("530");
    const post = await call(BASE + "/api/chat", { method: "POST", body: "{}" });
    expect(post.status).toBe(530);
  });

  it("?__failover=1 強制給備份（env 允許才認）", async () => {
    reset("ok");
    const forced = await call(BASE + "/blog?__failover=1");
    expect(forced.headers.get("x-failover-reason")).toBe("forced");
    expect(await forced.text()).toContain("BACKUP-BLOG");
    const off = await call(BASE + "/blog?__failover=1", {}, { FORCE_FAILOVER_ALLOWED: "0" });
    expect(off.headers.get("x-failover")).toBeNull();
  });

  it("HEAD 請求沒有 body", async () => {
    reset("530");
    const res = await call(BASE + "/blog", { method: "HEAD" });
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("");
  });
});

describe("build-bundle", () => {
  it("routeToFile／isExcludedRoute", () => {
    expect(routeToFile("/")).toBe("index.html");
    expect(routeToFile("/blog/x")).toBe("blog/x.html");
    expect(isExcludedRoute("/admin")).toBe(true);
    expect(isExcludedRoute("/admin/todo")).toBe(true);
    expect(isExcludedRoute("/administrator-guide")).toBe(false);
    expect(isExcludedRoute("/api/v1/now")).toBe(true);
    expect(isExcludedRoute("/blog")).toBe(false);
  });

  it("只收完整靜態頁；串流外殼預設不收；admin／api 不收；超過 25MiB 的 public 檔跳過", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "failover-slot-"));
    try {
      const slot = path.join(root, "slot");
      const app = path.join(slot, "server/app");
      fs.mkdirSync(path.join(app, "blog"), { recursive: true });
      fs.mkdirSync(path.join(slot, "static/chunks"), { recursive: true });
      fs.mkdirSync(path.join(root, "pub"), { recursive: true });
      const w = (f: string, c: string) => fs.writeFileSync(f, c);
      w(path.join(app, "index.html"), "<html>home</html>");
      w(path.join(app, "blog/x.html"), "<html>x</html>");
      w(path.join(app, "blog/x.meta"), "{}");
      w(path.join(app, "radar.html"), "<html>shell</html>");
      w(path.join(app, "radar.meta"), JSON.stringify({ postponed: "abc" }));
      w(path.join(app, "admin.html"), "<html>admin</html>");
      w(path.join(app, "_not-found.html"), "<html>404</html>");
      w(path.join(app, "robots.txt.body"), "User-agent: *");
      w(path.join(slot, "static/chunks/a.js"), "1");
      w(path.join(slot, "kbs-commit.txt"), "abc123\n");
      w(path.join(root, "pub/logo.svg"), "<svg/>");
      const big = path.join(root, "pub/big.bin");
      fs.closeSync(fs.openSync(big, "w"));
      fs.truncateSync(big, 26 * 1024 * 1024);
      const route = (routeType: string) => ({ routeType });
      w(
        path.join(slot, "prerender-manifest.json"),
        JSON.stringify({
          routes: {
            "/": route("page"),
            "/blog/x": route("page"),
            "/radar": route("page"),
            "/admin": route("page"),
            "/_not-found": route("page"),
            "/robots.txt": { routeType: "route", initialHeaders: { "content-type": "text/plain" } },
            "/api/v1/now": route("route"),
          },
        }),
      );
      expect(selectRoutes(slot).complete.sort((a: string, b: string) => a.localeCompare(b))).toEqual(["/", "/blog/x"]);
      expect(selectRoutes(slot, { shells: true }).shells).toEqual(["/radar"]);
      const out = path.join(root, "out");
      const r = buildBundle({ slot, out, publicDir: path.join(root, "pub") });
      expect(r.completePages).toBe(2);
      expect(r.commit).toBe("abc123");
      expect(r.skippedPublicOver25MiB).toEqual(["big.bin"]);
      expect(r.staticRouteFiles).toBe(1);
      for (const f of ["index.html", "blog/x.html", "robots.txt", "_next/static/chunks/a.js", "logo.svg", "404.html", "failover-miss.html", "_headers", "failover-manifest.json"]) {
        expect(fs.existsSync(path.join(out, f)), f).toBe(true);
      }
      for (const f of ["radar.html", "admin.html", "big.bin"]) expect(fs.existsSync(path.join(out, f)), f).toBe(false);
      expect(r.totalFiles).toBe(fs.readdirSync(out, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).length);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});
