// A2「停電也不斷線」的 Worker 核心（2026-12-07，原型）。
// 全部是純函式＋一個 createHandler（依賴用參數傳進來），所以 node／vitest 就能測，不需要 wrangler／miniflare。
// worker.mjs 只負責把 Cloudflare 的 fetch、環境變數接到這裡。設計與取捨見 docs/failover-design.md。
//
// 流程：請求進來 → 先問原站（Cloudflare Tunnel 後面的桌機）→ 原站逾時／丟例外／回 5xx（含 Cloudflare 的 530／1033）
// → 改給 Cloudflare Pages 上的備份（同一版 build 的靜態頁），加 X-Failover 標頭＋頁面最上面一行「目前是備援模式」。
// 原站正常時：原封不動回傳原站的回應（不改標頭、不讀 body，多的只有 Worker 那一跳）。

/** 備援頁面最上面那行小字（中／英／日，照網址前綴挑） */
export const BANNER_TEXT = {
  zh: "目前是備援模式 · 網站主機暫時離線，部分即時功能已隱藏",
  en: "Backup mode · the main server is offline, live features are hidden",
  ja: "バックアップモードで表示中 · メインサーバーが一時的にオフラインです",
};

/**
 * 備援模式要藏掉的動態功能（CSS selector）。現在只有一個約定：元件加 `data-failover-hide`、
 * 或整塊標 `data-live`（components/live/ 之後逐步補，見設計文件「第二階段」）。
 * 串流頁的載入中外殼不在這份備份裡（預設只放完整靜態頁），所以不需要藏 LoadingBlock。
 */
export const HIDE_SELECTORS = ["[data-failover-hide]", "[data-live]"];

/** 瀏覽器上報／心跳這類 POST：備援時直接 204，不讓 console 滿滿紅字（資料本來就收不到） */
export const BEACON_PATHS = ["/api/web-vitals", "/api/events", "/api/presence", "/api/csp-report", "/api/feedback"];

/** 備援頁面要補回的安全標頭（Next 的標頭是 server 送的，不在 .html 裡；內容跟 next.config.ts 的 contentSecurityPolicy() 同步，測試會比對關鍵項） */
export const SECURITY_HEADERS = {
  "Content-Security-Policy":
    "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline'; " +
    "img-src 'self' data: blob: https://ghchart.rshah.org https://i.scdn.co; font-src 'self' data:; connect-src 'self' https://cloudflareinsights.com; " +
    "worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};

export const DEFAULTS = {
  originTimeoutMs: 10_000, // 原站 10 秒沒給標頭就當作掛了（Tunnel 斷線時 Cloudflare 會立刻回 530，不會等到這麼久）
  breakerMs: 15_000, // 判定原站掛了之後 15 秒內的請求直接給備份，不再每個訪客都等一次逾時；之後放一個請求去探
};

/** 這個 HTTP 狀態算「原站出問題」嗎（Tunnel 斷線＝530＋1033；其他 52x、502／503／504、一般 5xx） */
export function isOriginFailure(status) {
  return status >= 500 && status <= 599;
}

/** 狀態是不是「整台原站掛了」（會觸發斷路器）。單頁 500 是程式錯誤，只備援那一頁、不動斷路器 */
export function isOriginDown(status) {
  return status === 502 || status === 503 || status === 504 || (status >= 520 && status <= 530);
}

/**
 * 這個請求屬於哪一類（決定掛掉時怎麼處理）：
 *  - page：HTML 頁面（GET／HEAD，沒有副檔名、或 .html）→ 給備份頁
 *  - asset：有副檔名的靜態檔（/_next/static/…、字型、圖片）→ 給 Pages 上同路徑的檔案
 *  - rsc：Next 客戶端換頁／預取（RSC 標頭或 _rsc 參數）→ 503，讓瀏覽器改成整頁導覽（會拿到備份頁）
 *  - beacon：上報用的 POST → 204
 *  - api：其他 /api、/mcp、/go、/admin → 不備援，原樣回傳原站的錯誤
 *  - other：其他方法（POST…）→ 原樣
 */
export function classify(method, url, headers) {
  const u = typeof url === "string" ? new URL(url) : url;
  const p = u.pathname;
  const m = method.toUpperCase();
  if (m === "POST" && BEACON_PATHS.includes(p)) return "beacon";
  if (m !== "GET" && m !== "HEAD") return "other";
  if (p.startsWith("/api/") || p === "/api" || p.startsWith("/mcp") || p.startsWith("/go/") || p.startsWith("/admin") || p.startsWith("/login")) return "api";
  if (headers.get("rsc") === "1" || u.searchParams.has("_rsc")) return "rsc";
  if (/\.[a-z0-9]+$/i.test(p) && !p.endsWith(".html")) return "asset";
  return "page";
}

/** 網址路徑 → Pages 上的路徑（去掉結尾斜線，空的變 /）。查詢字串不帶：備份是靜態檔 */
export function backupPath(pathname) {
  // 開頭的多個斜線一律收成一個：`//evil.com/x`（或 `/.//evil.com`，URL 會把 dot segment 正規化成 `//evil.com`）
  // 丟給 new URL(path, base) 會被當成 protocol-relative URL，Worker 就會去抓別人的網站（SSRF）
  const p = ("/" + pathname.replace(/^\/+/, "")).replace(/\/+$/, "");
  return p === "" ? "/" : p;
}

/**
 * 請求路徑 → S3 物件 key（對應 build-bundle.mjs 的檔案配置：/ → index.html、/blog/x → blog/x.html、有副檔名照原樣）。
 * 不合法的路徑回 null（呼叫端當作「備份裡沒有」）：解碼失敗、含 `.`／`..` 區段、反斜線、控制字元。
 * 備份網址是 bucket 加這個 key，主機固定，沒有任何地方會用請求內容決定「連去哪個主機」。
 */
export function pathToKey(pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  const segs = decoded.split("/").filter((x) => x !== "");
  if (segs.length === 0) return "index.html";
  for (const seg of segs) {
    if (seg === "." || seg === ".." || /[\\\u0000-\u001f]/.test(seg)) return null;
  }
  const last = segs[segs.length - 1];
  if (/\.[a-z0-9]+$/i.test(last)) return segs.join("/");
  return segs.join("/") + ".html";
}

export function langOf(pathname) {
  if (pathname === "/en" || pathname.startsWith("/en/")) return "en";
  if (pathname === "/ja" || pathname.startsWith("/ja/")) return "ja";
  return "zh";
}

/**
 * 備援橫幅＝一段 <style>：用 body::before 在頁面最上面顯示一行小字，同時隱藏動態功能。
 * ⚠️ 不能塞 <div> 進 <body>、也不能改 <html> 的屬性：React hydration 會把「它沒渲染過的節點／屬性」整個清掉
 * （2026-12-07 實測：<div> 被移除、<html data-failover> 被清空；只有 <head> 裡的 <style> 活下來）。
 * 偽元素不是 DOM 節點，React 看不到，所以橫幅用 CSS content 顯示。頁面 body 是 flex-col，::before 會是第一個項目、在導覽列上面。
 */
export function bannerHtml(lang) {
  const text = BANNER_TEXT[lang] ?? BANNER_TEXT.zh;
  return (
    `<style id="kbs-failover-css">${HIDE_SELECTORS.join(",")}{display:none!important}` +
    `body::before{content:"${text}";display:block;padding:6px 12px;text-align:center;font:12px/1.6 system-ui,sans-serif;color:#6b6b6b;background:#f0ede8}` +
    `[data-theme=dark] body::before{color:#a8a8a8;background:#26241f}</style>`
  );
}

/** 把備援 <style> 塞進 <head> 結尾。找不到 </head>（理論上不會）就原樣回傳——寧可沒有橫幅也不要弄壞頁面。 */
export function injectFailover(html, lang) {
  const at = html.search(/<\/head>/i);
  if (at < 0) return html;
  return html.slice(0, at) + bannerHtml(lang) + html.slice(at);
}

/** 斷路器（每個 Worker isolate 各自一份；時間用參數傳進來方便測） */
export function createBreaker(ms = DEFAULTS.breakerMs) {
  let openUntil = 0;
  return {
    /** 現在要不要直接跳過原站（斷路器開著）。時間到了回 false＝這個請求去探原站 */
    isOpen: (now) => now < openUntil,
    trip: (now) => {
      openUntil = now + ms;
    },
    reset: () => {
      openUntil = 0;
    },
  };
}

function failoverHeaders(base, reason, extra = {}) {
  const h = new Headers(base);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) h.set(k, v);
  h.set("X-Failover", "1");
  h.set("X-Failover-Reason", String(reason));
  // 備份頁不能被 Cloudflare 或瀏覽器快取：快取了的話，原站恢復後訪客還會一直看到備份
  h.set("Cache-Control", "no-store");
  h.delete("ETag");
  h.delete("Last-Modified");
  h.delete("Content-Length");
  h.delete("Content-Encoding");
  for (const [k, v] of Object.entries(extra)) h.set(k, v);
  return h;
}

/**
 * 建立 Worker 的處理函式。
 * deps：
 *   fetchOrigin(request, signal) → Response   問原站（正式環境就是 fetch(request, {signal})）
 *   fetchBackup(pathname)        → Response   向 Pages 要備份（pathname 已整理過）
 *   now()                        → 毫秒       時鐘
 * env：{ FORCE_FAILOVER_ALLOWED?: "1" }（允許 ?__failover=1 強制看備份，驗證用）
 */
export function createHandler(deps, options = {}) {
  const opt = { ...DEFAULTS, ...options };
  const breaker = options.breaker ?? createBreaker(opt.breakerMs);

  async function backupResponse(request, url, reason) {
    const kind = classify(request.method, url, request.headers);
    if (kind === "beacon") return new Response(null, { status: 204, headers: failoverHeaders({}, reason) });
    if (kind === "rsc") {
      return new Response("failover: soft navigation unavailable", { status: 503, headers: failoverHeaders({ "Content-Type": "text/plain; charset=utf-8" }, reason) });
    }
    if (kind === "api" || kind === "other") {
      // 沒有備份可給的 API／非 GET：回乾淨的 503 JSON（不要拿備份頁的 404 充數）
      return new Response(JSON.stringify({ error: "failover", message: "origin unavailable" }), {
        status: 503,
        headers: failoverHeaders({ "Content-Type": "application/json; charset=utf-8", "Retry-After": "60" }, reason),
      });
    }
    const path = backupPath(url.pathname);
    let res;
    try {
      res = await deps.fetchBackup(path);
    } catch {
      return new Response("backup unavailable", { status: 502, headers: failoverHeaders({ "Content-Type": "text/plain; charset=utf-8" }, reason) });
    }
    if (kind === "asset") {
      // 靜態檔：Pages 有就給（_next/static 檔名帶 hash，內容不變，可以長快取）；沒有就 404
      if (!res.ok) return new Response("not in backup", { status: 404, headers: failoverHeaders({ "Content-Type": "text/plain; charset=utf-8" }, reason) });
      const h = failoverHeaders(res.headers, reason, {});
      if (path.startsWith("/_next/static/")) h.set("Cache-Control", "public, max-age=31536000, immutable");
      return new Response(request.method === "HEAD" ? null : res.body, { status: 200, headers: h });
    }
    // page：備份裡沒有這頁（串流頁、API 型頁面、不存在的網址）→ 「這頁備援模式沒有」的說明頁，503＋Retry-After，不要假裝 200
    if (!res.ok) {
      const miss = await deps.fetchBackup("/failover-miss.html").catch(() => null);
      const body = miss && miss.ok ? await miss.text() : "<!doctype html><title>Offline</title><p>Temporarily offline.";
      return new Response(request.method === "HEAD" ? null : body, {
        status: 503,
        headers: failoverHeaders({ "Content-Type": "text/html; charset=utf-8", "Retry-After": "300", "X-Robots-Tag": "noindex" }, reason),
      });
    }
    const html = injectFailover(await res.text(), langOf(url.pathname));
    return new Response(request.method === "HEAD" ? null : html, { status: 200, headers: failoverHeaders({ "Content-Type": "text/html; charset=utf-8" }, reason) });
  }

  return async function handle(request, env = {}) {
    const url = new URL(request.url);
    const kind = classify(request.method, url, request.headers);

    // 驗證用：?__failover=1 強制給備份（env.FORCE_FAILOVER_ALLOWED 才認；上線後可關掉）
    if (env.FORCE_FAILOVER_ALLOWED === "1" && url.searchParams.get("__failover") === "1" && kind === "page") {
      url.searchParams.delete("__failover");
      return backupResponse(request, url, "forced");
    }

    if (breaker.isOpen(deps.now())) return backupResponse(request, url, "breaker");

    let res;
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), opt.originTimeoutMs);
    try {
      res = await deps.fetchOrigin(request, ctl.signal);
    } catch {
      clearTimeout(timer);
      breaker.trip(deps.now());
      return backupResponse(request, url, "unreachable");
    }
    clearTimeout(timer);

    if (!isOriginFailure(res.status)) {
      breaker.reset();
      return res; // 正常：原樣回傳
    }
    if (isOriginDown(res.status)) breaker.trip(deps.now());
    // api／other：沒有備份可給，原站的錯誤原樣回（不遮掉真實狀況）
    if (kind === "api" || kind === "other") return res;
    return backupResponse(request, url, res.status);
  };
}
