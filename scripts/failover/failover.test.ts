// A2 備援 Worker 的測試：純函式＋假原站／假 Azure Blob 的整合（全部本機、不碰 Cloudflare）。
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import * as core from "./core.mjs";
import { startOriginSim, startAzureSim, makeSimHandler } from "./simulate.mjs";
import { azDelete, azFetch, azList, azPut, blobUrl, createAzureBackup, encodeBlobPath, normalizeSas, parseSas, redact } from "./azure-blob.mjs";
import { publishBundle, contentTypeOf, checkSas } from "./publish-azure.mjs";
import { buildBundle, isExcludedRoute, routeToFile, selectRoutes } from "./build-bundle.mjs";
import { acquireLock, describeExit, parseArgs, releaseLock } from "./publish-bg.mjs";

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

describe("handler（假原站＋假 Azure，備份經 publishBundle 上傳、createAzureBackup 讀回）", () => {
  let dir: string;
  let origin: Awaited<ReturnType<typeof startOriginSim>>;
  let az: Awaited<ReturnType<typeof startAzureSim>>;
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
    fs.mkdirSync(path.join(dir, "blog/tags"), { recursive: true });
    fs.writeFileSync(path.join(dir, "blog/tags/中文 標籤.html"), page("BACKUP-ZH-TAG")); // 中文＋空白的檔名：blob 名稱編碼要對
    origin = await startOriginSim();
    az = await startAzureSim();
    await publishBundle({ dir, cfg: az.cfg }); // 寫入用 SAS（racwdl）
    call = makeSimHandler({ originUrl: origin.url, azureCfg: az.readCfg, now: () => clock, originTimeoutMs: 300 });
  });
  afterAll(async () => {
    await origin.close();
    await az.close();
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

  it("中文路徑：/blog/tags/<中文> 找得到備份", async () => {
    reset("530");
    const res = await call(BASE + "/blog/tags/" + encodeURIComponent("中文 標籤"));
    expect(res.status).toBe(200);
    expect(await res.text()).toContain("BACKUP-ZH-TAG");
  });

  it("路徑穿越／protocol-relative 都只會 404，不會連去別的主機", async () => {
    reset("530");
    const before = { ...az.stats };
    for (const p of ["//evil.com/x", "/.//evil.com", "/a/%2e%2e/%2e%2e/secret", "/%E0%A4%A", "/blog/..%5Csecret"]) {
      const res = await call(BASE + p);
      expect([404, 503], p).toContain(res.status);
    }
    expect(az.stats.badAuth).toBe(before.badAuth);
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

describe("azure-blob 純函式", () => {
  it("normalizeSas：去掉開頭 ?；整條 Blob SAS URL 只留 token", () => {
    expect(normalizeSas("?sp=r&sig=abc")).toBe("sp=r&sig=abc");
    expect(normalizeSas("  sp=r&sig=abc \n")).toBe("sp=r&sig=abc");
    expect(normalizeSas("https://acct.blob.core.windows.net/failover?sp=r&sig=abc")).toBe("sp=r&sig=abc");
  });

  it("parseSas：到期日、權限、範圍、有沒有簽名", () => {
    const p = parseSas("sp=racwdl&st=2026-01-01T00%3A00%3A00Z&se=2027-06-01T00%3A00%3A00Z&spr=https&sv=2023-11-03&sr=c&sig=XYZ%2B");
    expect(p.permissions).toBe("racwdl");
    expect(p.resource).toBe("c");
    expect(p.expires?.toISOString()).toBe("2027-06-01T00:00:00.000Z");
    expect(p.hasSignature).toBe(true);
    expect(parseSas("garbage").expires).toBeNull();
    expect(parseSas("se=not-a-date&sig=x").expires).toBeNull();
  });

  it("redact：遮掉簽名", () => {
    expect(redact("failed sp=r&sig=AbC%2Bdef&x=1 end")).not.toContain("AbC");
    expect(redact("sig=AbC")).toBe("sig=…");
  });

  it("blobUrl／encodeBlobPath：中文、空白、# ? 都編碼；endpoint 用 path-style", () => {
    expect(encodeBlobPath("blog/tags/中文 標籤#1.html")).toBe("blog/tags/%E4%B8%AD%E6%96%87%20%E6%A8%99%E7%B1%A4%231.html");
    expect(blobUrl({ account: "acc", container: "c" }, "a/b.html")).toBe("https://acc.blob.core.windows.net/c/a/b.html");
    expect(blobUrl({ account: "acc", container: "c" })).toBe("https://acc.blob.core.windows.net/c");
    expect(blobUrl({ account: "acc", container: "c", endpoint: "http://127.0.0.1:1/" }, "x.html")).toBe("http://127.0.0.1:1/acc/c/x.html");
  });

  it("checkSas：缺權限、範圍不對、已過期、快到期、沒有簽名", () => {
    const now = new Date("2026-12-11T00:00:00Z");
    const mk = (o: { sp?: string; se?: string; sr?: string; sig?: boolean }) => `sp=${o.sp ?? "racwdl"}&se=${encodeURIComponent(o.se ?? "2027-12-11T00:00:00Z")}&sr=${o.sr ?? "c"}${o.sig === false ? "" : "&sig=x"}`;
    expect(checkSas(mk({}), { label: "W", need: "rcwdl", now })).toMatchObject({ errors: [], warnings: [] });
    expect(checkSas(mk({ sp: "r" }), { label: "W", need: "rcwdl", now }).errors[0]).toContain("cwdl");
    expect(checkSas(mk({ sr: "b" }), { label: "W", need: "r", now }).errors[0]).toContain("容器");
    expect(checkSas(mk({ se: "2026-12-01T00:00:00Z" }), { label: "W", need: "r", now }).errors[0]).toContain("到期");
    const soon = checkSas(mk({ se: "2026-12-25T00:00:00Z" }), { label: "R", need: "r", now });
    expect(soon.errors).toEqual([]);
    expect(soon.warnings[0]).toContain("剩 14 天");
    expect(checkSas(mk({ sig: false }), { label: "W", need: "r", now }).errors[0]).toContain("sig=");
    // 訊息只有欄位名稱與日期，不含 token
    expect(JSON.stringify(checkSas("sp=r&se=2020-01-01T00:00:00Z&sr=c&sig=SECRETSIG", { label: "W", need: "r", now }))).not.toContain("SECRETSIG");
  });
});

describe("pathToKey", () => {
  it("對應 build-bundle 的檔案配置", () => {
    expect(core.pathToKey("/")).toBe("index.html");
    expect(core.pathToKey("/blog")).toBe("blog.html");
    expect(core.pathToKey("/en/tools/jpy")).toBe("en/tools/jpy.html");
    expect(core.pathToKey("/_next/static/chunks/a.js")).toBe("_next/static/chunks/a.js");
    expect(core.pathToKey("/favicon.ico")).toBe("favicon.ico");
    expect(core.pathToKey("/blog/tags/" + encodeURIComponent("中文"))).toBe("blog/tags/中文.html");
  });
  it("不合法的路徑回 null", () => {
    expect(core.pathToKey("/a/../b")).toBeNull();
    expect(core.pathToKey("/a/./b")).toBeNull();
    expect(core.pathToKey("/%E0%A4%A")).toBeNull();
    expect(core.pathToKey("/a%5Cb")).toBeNull();
    expect(core.pathToKey("/a%00b")).toBeNull();
  });
});

describe("publishBundle／azure（假 Azure Blob）", () => {
  let dir: string;
  const write = (rel: string, content: string | Buffer) => {
    const f = path.join(dir, rel);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, content);
  };
  beforeAll(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "failover-pub-"));
  });
  afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

  it("上傳、第二次跳過沒變的、改了才重傳、多的舊檔最後才刪、manifest 最後寫", async () => {
    const az = await startAzureSim({ pageSize: 2 }); // 一頁只給 2 筆，測 marker 分頁
    try {
      write("index.html", "<html>home</html>");
      write("blog/a b.html", "<html>a</html>");
      write("_next/static/chunks/x.js", "console.log(1)");
      write("img/p.png", Buffer.from([1, 2, 3, 4]));
      write("failover-manifest.json", '{"v":1}');
      const r1 = await publishBundle({ dir, cfg: az.cfg });
      expect(r1.upload).toBe(4);
      expect([...az.store.keys()].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))).toEqual(["_next/static/chunks/x.js", "blog/a b.html", "failover-manifest.json", "img/p.png", "index.html"]);
      expect(az.store.get("index.html")!.headers["content-encoding"]).toBe("gzip");
      expect(az.store.get("img/p.png")!.headers["content-encoding"]).toBeUndefined();
      expect(az.store.get("_next/static/chunks/x.js")!.headers["cache-control"]).toContain("immutable");
      expect(az.store.get("index.html")!.headers["cache-control"]).toBe("no-store");
      expect(az.store.get("index.html")!.headers["content-type"]).toContain("text/html");

      const putsBefore = az.stats.puts;
      const r2 = await publishBundle({ dir, cfg: az.cfg });
      expect(r2.upload).toBe(0);
      expect(r2.skipped).toBe(4);
      expect(az.stats.puts - putsBefore).toBe(1); // 只有 manifest 每次重寫

      write("index.html", "<html>home v2</html>");
      az.store.set("old-page.html", { body: Buffer.from("x"), headers: {} });
      const r3 = await publishBundle({ dir, cfg: az.cfg });
      expect(r3.upload).toBe(1);
      expect(r3.deleted).toBe(1);
      expect(az.store.has("old-page.html")).toBe(false);
    } finally {
      await az.close();
    }
  });

  it("dry-run 不連網（假 Azure 沒有收到任何請求）", async () => {
    const az = await startAzureSim();
    try {
      write("index.html", "<html>home</html>");
      const r = await publishBundle({ dir, cfg: az.cfg, dryRun: true });
      expect(r.dryRun).toBe(true);
      expect(az.stats.puts + az.stats.lists + az.stats.gets + az.stats.deletes).toBe(0);
    } finally {
      await az.close();
    }
  });

  it("一次要刪超過一半舊物件：拒絕（除非 force）", async () => {
    const az = await startAzureSim();
    try {
      for (let i = 0; i < 30; i++) az.store.set(`p${i}.html`, { body: Buffer.from("x"), headers: {} });
      await expect(publishBundle({ dir, cfg: az.cfg })).rejects.toThrow(/太多/);
      expect(az.store.size).toBe(30); // 什麼都沒動
      await publishBundle({ dir, cfg: az.cfg, force: true });
      expect(az.store.has("p0.html")).toBe(false);
    } finally {
      await az.close();
    }
  });

  it("List 認得 Encoded=true 的名稱（含 XML 不允許字元）與 XML 跳脫（& <）", async () => {
    const az = await startAzureSim();
    try {
      for (const k of ["a&b<c>.html", "ctl\u0001char.html", "中文/標籤 1.html"]) await azPut(az.cfg, k, Buffer.from("x"));
      const list = await azList(az.cfg);
      const byCode = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
      expect([...list.keys()].sort(byCode)).toEqual(["a&b<c>.html", "ctl\u0001char.html", "中文/標籤 1.html"].sort(byCode));
      expect(list.get("中文/標籤 1.html")!.size).toBe(1);
      expect(list.get("a&b<c>.html")!.md5).toMatch(/^[A-Za-z0-9+/]{22}==$/);
    } finally {
      await az.close();
    }
  });

  it("Content-MD5 不符：Azure 拒收（400），不會存進壞資料", async () => {
    const az = await startAzureSim();
    try {
      await expect(azPut(az.cfg, "x.html", Buffer.from("abc"), { md5: Buffer.from("0123456789abcdef").toString("base64") })).rejects.toThrow(/400.*Md5Mismatch/);
      expect(az.store.size).toBe(0);
    } finally {
      await az.close();
    }
  });

  it("唯讀 SAS 不能寫、不能刪、不能列（403 AuthorizationPermissionMismatch）；能讀", async () => {
    const az = await startAzureSim();
    try {
      await azPut(az.cfg, "blog.html", Buffer.from("<html>b</html>"), { contentType: "text/html" });
      await expect(azPut(az.readCfg, "evil.html", Buffer.from("x"))).rejects.toThrow(/403 AuthorizationPermissionMismatch/);
      await expect(azDelete(az.readCfg, "blog.html")).rejects.toThrow(/403/);
      await expect(azList(az.readCfg)).rejects.toThrow(/403/);
      expect(az.store.has("evil.html")).toBe(false);
      expect(az.store.has("blog.html")).toBe(true);
      expect((await azFetch(az.readCfg, { method: "GET", key: "blog.html" })).status).toBe(200);
    } finally {
      await az.close();
    }
  });

  it("SAS 過期／簽名錯：list 失敗、錯誤訊息不含 sig", async () => {
    let t = 1_000_000;
    const az = await startAzureSim({ nowMs: () => t });
    try {
      const short = { ...az.cfg, sas: az.issueSas({ permissions: "racwdl", expiresMs: t + 1000 }) };
      expect((await azList(short)).size).toBe(0);
      t += 2000; // 過期
      const sig = /sig=([^&]+)/.exec(short.sas)![1];
      const err = await azList(short).catch((e) => e as Error);
      expect(String(err)).toMatch(/403 AuthenticationFailed/);
      expect(String(err)).not.toContain(sig);
      const bad = await azList({ ...az.cfg, sas: "sp=racwdl&sr=c&sig=do-not-leak-this" }).catch((e) => e as Error);
      expect(String(bad)).toMatch(/403/);
      expect(String(bad)).not.toContain("do-not-leak-this");
    } finally {
      await az.close();
    }
  });

  it("createAzureBackup：不存在 → 404；SAS 壞掉（403）→ 丟例外（不能當成「沒有這頁」）；Azure 掛了 → 丟例外", async () => {
    const az = await startAzureSim();
    try {
      await azPut(az.cfg, "blog.html", Buffer.from("<html>b</html>"), { contentType: "text/html" });
      const get = createAzureBackup(az.readCfg);
      const ok = await get("/blog");
      expect(ok.status).toBe(200);
      expect(ok.headers.get("content-type")).toContain("text/html");
      expect(ok.headers.get("x-ms-request-id")).toBeNull(); // 內部標頭不外送
      expect((await get("/nope")).status).toBe(404);
      expect((await get("/a/../b")).status).toBe(404);
      await expect(createAzureBackup({ ...az.readCfg, sas: "sp=r&sr=c&sig=wrong" })("/blog")).rejects.toThrow(/403/);
    } finally {
      await az.close();
    }
    const dead = await startAzureSim();
    const cfg = dead.readCfg;
    await dead.close();
    await expect(createAzureBackup(cfg)("/blog")).rejects.toThrow();
  });

  it("contentTypeOf", () => {
    expect(contentTypeOf("a/b.html")).toContain("text/html");
    expect(contentTypeOf("x.woff2")).toBe("font/woff2");
    expect(contentTypeOf("noext")).toBe("application/octet-stream");
  });
});

describe("handler：唯讀 SAS 過期或貼錯（原站掛掉時）", () => {
  it("備份讀取失敗 → 502（不是假裝「備份沒有這頁」的 503），同時不洩漏 SAS", async () => {
    let t = 1_000_000;
    const az = await startAzureSim({ nowMs: () => t });
    const origin = await startOriginSim();
    try {
      const d = fs.mkdtempSync(path.join(os.tmpdir(), "failover-sas-"));
      fs.writeFileSync(path.join(d, "index.html"), "<html><head></head><body>BACKUP-HOME</body></html>");
      await publishBundle({ dir: d, cfg: az.cfg });
      fs.rmSync(d, { recursive: true, force: true });
      const readSas = az.issueSas({ permissions: "r", expiresMs: t + 60_000 });
      let clock = 5_000_000;
      const call = makeSimHandler({ originUrl: origin.url, azureCfg: { ...az.readCfg, sas: readSas }, now: () => clock, originTimeoutMs: 300 });
      origin.state.mode = "530";
      const good = await call(BASE + "/");
      expect(good.status).toBe(200);
      expect(good.headers.get("x-failover")).toBe("1");
      expect(await good.text()).toContain("BACKUP-HOME");

      t += 120_000; // SAS 過期
      clock += 60_000; // 斷路器過期
      const expired = await call(BASE + "/");
      expect(expired.status).toBe(502);
      const text = await expired.text();
      expect(text).toContain("backup unavailable");
      expect(text).not.toContain(/sig=([^&]+)/.exec(readSas)![1]);
    } finally {
      await origin.close();
      await az.close();
    }
  });
});

describe("publish-bg（deploy.ps1 背景發佈的包裝）", () => {
  it("parseArgs：--repo 自己用，-- 之後全部轉交 publish-azure.mjs", () => {
    expect(parseArgs(["--repo", "C:/r", "--", "--slot", "C:/r/.live/.next-b", "--min-interval-hours", "6"])).toEqual({
      repo: "C:/r",
      rest: ["--slot", "C:/r/.live/.next-b", "--min-interval-hours", "6"],
    });
    expect(parseArgs(["--repo", "C:/r", "--slot", "x"])).toEqual({ repo: "C:/r", rest: ["--slot", "x"] });
    expect(parseArgs(["--slot", "x"]).repo).toBeUndefined();
  });

  it("describeExit：0 完成、3 沒設變數只是略過、其他都是 FAILED", () => {
    expect(describeExit(0, null)).toMatch(/^done/);
    expect(describeExit(3, null)).toMatch(/^skipped/);
    expect(describeExit(4, null)).toMatch(/^\[FAILED\].*SAS/);
    expect(describeExit(1, null)).toBe("[FAILED] exit 1");
    expect(describeExit(null, "SIGTERM")).toMatch(/SIGTERM/);
  });

  it("acquireLock：活著的鎖擋下、死掉或太舊的鎖蓋掉、只放自己的鎖", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "failover-lock-"));
    const f = path.join(d, "failover-publish.lock");
    const now = Date.parse("2026-12-13T16:00:00Z");
    try {
      expect(acquireLock(f, { now, pid: 111 })).toBeNull();
      // 另一個程序（pid 111 還活著、10 分鐘前拿的）→ 擋下
      expect(acquireLock(f, { now: now + 600_000, pid: 222, isAlive: () => true })).toMatch(/還在跑（pid 111，10 分鐘前/);
      // pid 不在了 → 殘留，蓋掉
      expect(acquireLock(f, { now: now + 600_000, pid: 222, isAlive: () => false })).toBeNull();
      expect(JSON.parse(fs.readFileSync(f, "utf8")).pid).toBe(222);
      // 超過 3 小時 → 殘留（就算 pid 被別的程序重用、看起來活著）
      expect(acquireLock(f, { now: now + 4 * 3600_000, pid: 333, isAlive: () => true })).toBeNull();
      // 壞掉的內容 → 殘留
      fs.writeFileSync(f, "{not json");
      expect(acquireLock(f, { now, pid: 444, isAlive: () => true })).toBeNull();
      // releaseLock 只刪自己的
      releaseLock(f, 999);
      expect(fs.existsSync(f)).toBe(true);
      releaseLock(f, 444);
      expect(fs.existsSync(f)).toBe(false);
    } finally {
      fs.rmSync(d, { recursive: true, force: true });
    }
  });
});
