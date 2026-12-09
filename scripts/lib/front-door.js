// 前門的反向代理（TODO U1，2026-12-01）：scripts/server.js 收到的請求原樣轉給「目前上線的那個槽」的 Next server（scripts/next-worker.js）。
// 部署時 server.js 換一個 target 就切好了，對外的 port（3000）跟 Cloudflare Tunnel 都不用動，網站不會停。
//
// 要原樣轉過去的東西（訪客統計、後台門禁、雷達頁的串流都靠它們）：
// - 標頭：cf-connecting-ip、cf-ipcountry、x-forwarded-*、user-agent、cookie 全部照帶。只拿掉 hop-by-hop 標頭（connection、keep-alive…，
//   這些只管「這一段連線」，HTTP 規定代理不能往下傳）。
//   x-forwarded-for 沒有的話補成訪客的 socket 位址：Next 自己也會這樣補（base-server.js 的 `x-forwarded-for ??= socket.remoteAddress`），
//   但 worker 看到的 socket 一律是 127.0.0.1（前門），不先補就會把區網直連的訪客也當成 127.0.0.1。其他 x-forwarded-* 讓 Next 自己補，跟以前一樣
// - 回應：一收到 chunk 就往外寫（pipe），Suspense 串流的頁面（/radar）照樣一段一段出來，不會整頁憋完才送
// - WebSocket（upgrade）：原封不動接到 worker 的 socket 上（目前網站沒用到；worker 沒處理 upgrade 的話跟以前一樣直接斷）
// - 版本交接：切到新版之後，還拿著舊版 HTML 的瀏覽器會來要舊版的 /_next/static/…。新版 worker 沒有那些檔案（404），
//   就從上一版的槽資料夾直接讀檔回應（兩個槽輪流 build，上一版的檔案到下一次部署才會被清）
// - 唯一會改的回應標頭：公開即時頁 HTML 的 Cache-Control（no-store → no-cache，讓上一頁用得到 bfcache；2026-12-01，見 lib/bfcache-pages.js）
"use strict";

const fs = require("node:fs");
const { redactUrl } = require("./redact-url");
const http = require("node:http");
const net = require("node:net");
const path = require("node:path");
const { relaxedCacheControl } = require("./bfcache-pages");
const { PEER_HEADER, setPeerHeader } = require("./peer-header");

// RFC 9110 §7.6.1：只管這一段連線的標頭，代理不能往下傳。
// ⚠️ 只拿掉這份固定清單，**不理會 Connection 標頭裡列出的名字**（RFC 說那些也要拿掉，但這裡刻意不照做）：
// 後台門禁（features/admin/lib/auth.ts 的 isLocalRequest）是看 cf-connecting-ip／cf-ipcountry「有沒有」判斷本機，
// 外面送 `Connection: cf-connecting-ip, cf-ipcountry` 的話，照 RFC 拿掉就等於把外部請求變成本機、直接進後台（2026-12-01 安全審查）。
// 以前 Next 直接接 cloudflared，Node 也不會因為 Connection 拿掉任何標頭，所以這樣跟以前一致
const HOP_BY_HOP = new Set([
  "connection",
  "keep-alive",
  "proxy-connection",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
]);

/**
 * @param {Record<string, string | string[] | undefined>} headers
 * @returns {Record<string, string | string[]>}
 */
function stripHopByHop(headers) {
  /** @type {Record<string, string | string[]>} */
  const out = {};
  for (const [k, v] of Object.entries(headers)) {
    if (v === undefined || HOP_BY_HOP.has(k)) continue;
    out[k] = v;
  }
  return out;
}

/**
 * 要送給 worker 的請求標頭
 * @param {{ headers: Record<string, string | string[] | undefined>, socket?: { remoteAddress?: string } }} req
 */
function forwardHeaders(req) {
  const h = stripHopByHop(req.headers);
  if (h["x-forwarded-for"] === undefined && req.socket && req.socket.remoteAddress) h["x-forwarded-for"] = req.socket.remoteAddress;
  return setPeerHeader(h, req.socket); // 後台門禁認這個（lib/peer-header.js）：外面送的一律蓋掉
}

// 上一版槽資料夾裡的靜態檔：只補 /_next/static/（檔名帶雜湊、內容不會變，所以可以 immutable）
const STATIC_TYPES = {
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".wasm": "application/wasm",
};

/** /_next/static/<rest> → 某個槽的 <distDir>/static/<rest>；不能跳出 static 資料夾（..、編碼過的 ..、絕對路徑都擋） */
function staticFilePath(distAbs, url) {
  const p = String(url || "").split("?")[0];
  if (!p.startsWith("/_next/static/")) return null;
  let rest;
  try {
    rest = decodeURIComponent(p.slice("/_next/static/".length));
  } catch {
    return null;
  }
  if (!rest || rest.includes("\0")) return null;
  const root = path.join(distAbs, "static");
  const file = path.resolve(root, rest);
  if (!file.startsWith(root + path.sep)) return null;
  return file;
}

function tryServeStatic(dirs, req, res) {
  for (const dir of dirs) {
    const file = staticFilePath(dir, req.url);
    if (!file) return false;
    let st;
    try {
      st = fs.statSync(file);
    } catch {
      continue;
    }
    if (!st.isFile()) continue;
    res.writeHead(200, {
      "Content-Type": STATIC_TYPES[path.extname(file).toLowerCase()] || "application/octet-stream",
      "Content-Length": st.size,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Kbs-Fallback": "previous-slot",
    });
    if (req.method === "HEAD") res.end();
    else fs.createReadStream(file).pipe(res);
    return true;
  }
  return false;
}

const RETRY_CODES = new Set(["ECONNREFUSED", "ECONNRESET", "EPIPE"]);

/**
 * @param {object} o
 * @param {() => ({ port: number, agent: http.Agent, inflight: number } | null)} o.getTarget  目前上線的 worker
 * @param {() => string[]} [o.staticFallbackDirs]  上一版槽的 distDir 絕對路徑（新版 404 的 /_next/static/ 去這裡找）
 * @param {(line: string) => void} [o.log]
 */
function createProxy({ getTarget, staticFallbackDirs = () => [], log = () => {} }) {
  function unavailable(res) {
    if (res.headersSent) return res.destroy();
    res.writeHead(503, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "Retry-After": "5" });
    res.end("Service restarting, please retry in a few seconds.");
  }

  function send(req, res, target, attempt) {
    target.inflight++;
    let released = false;
    const release = () => {
      if (!released) {
        released = true;
        target.inflight--;
      }
    };
    const proxyReq = http.request({
      host: "127.0.0.1",
      port: target.port,
      method: req.method,
      path: req.url,
      headers: forwardHeaders(req),
      agent: target.agent,
    });
    // 103 Early Hints 之類的 1xx 照轉
    proxyReq.on("information", (info) => {
      if (info.statusCode === 103 && typeof res.writeEarlyHints === "function") {
        try {
          res.writeEarlyHints(stripHopByHop(info.headers));
        } catch {}
      }
    });
    proxyReq.on("response", (proxyRes) => {
      // 版本交接：新版沒有的舊 chunk 從上一版的資料夾補
      if (proxyRes.statusCode === 404 && (req.method === "GET" || req.method === "HEAD") && String(req.url).startsWith("/_next/static/")) {
        const dirs = staticFallbackDirs();
        if (dirs.length && tryServeStatic(dirs, req, res)) {
          proxyRes.resume();
          proxyRes.on("end", release);
          proxyRes.on("error", release);
          return;
        }
      }
      const headers = stripHopByHop(proxyRes.headers);
      // 公開即時頁的 no-store 換成 no-cache，按上一頁才用得到 bfcache（白名單跟理由在 lib/bfcache-pages.js）
      const cc = relaxedCacheControl(req, proxyRes.statusCode, headers);
      if (cc) headers["cache-control"] = cc;
      res.writeHead(proxyRes.statusCode, proxyRes.statusMessage, headers);
      // 串流：一個 chunk 進來就寫出去（Suspense 的分段 HTML、RSC）
      proxyRes.pipe(res);
      proxyRes.on("end", release);
      proxyRes.on("error", () => {
        release();
        res.destroy();
      });
      proxyRes.on("close", release);
    });
    proxyReq.on("error", (err) => {
      release();
      if (res.headersSent || res.destroyed) return res.destroy();
      // 還沒收到回應就斷：沒有 body 的請求可以安全重送一次（keep-alive 連線剛好被 worker 關掉、或剛好切槽、舊 worker 結束）
      const now = getTarget();
      const noBody = req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS";
      if (attempt === 0 && noBody && RETRY_CODES.has(err.code) && now) return send(req, res, now, 1);
      log(`[front-door] upstream error ${req.method} ${redactUrl(req.url)} → :${target.port} ${err.code || err.message}`);
      if (err.code === "ECONNREFUSED") return unavailable(res);
      res.writeHead(502, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" });
      res.end("Bad Gateway");
    });
    // 訪客中途離開：把 worker 那邊的請求也斷掉，不要讓它繼續算一頁沒人要的串流
    res.on("close", () => {
      if (!res.writableFinished) proxyReq.destroy();
      release();
    });
    if (attempt === 0) req.pipe(proxyReq);
    else proxyReq.end();
  }

  function handle(req, res) {
    const target = getTarget();
    if (!target) return unavailable(res);
    send(req, res, target, 0);
  }

  function upgrade(req, socket, head) {
    const target = getTarget();
    if (!target) return socket.destroy();
    target.inflight++;
    let released = false;
    const release = () => {
      if (!released) {
        released = true;
        target.inflight--;
      }
    };
    const upstream = net.connect(target.port, "127.0.0.1", () => {
      // upgrade 要保留 connection／upgrade 標頭，所以這裡不走 stripHopByHop
      const lines = [`${req.method} ${req.url} HTTP/1.1`];
      const raw = req.rawHeaders;
      let hasXff = false;
      for (let i = 0; i < raw.length; i += 2) {
        const name = raw[i].toLowerCase();
        if (name === PEER_HEADER) continue; // 外面送的不算，下面用真實對端位址重寫
        if (name === "x-forwarded-for") hasXff = true;
        lines.push(`${raw[i]}: ${raw[i + 1]}`);
      }
      if (!hasXff && socket.remoteAddress) lines.push(`X-Forwarded-For: ${socket.remoteAddress}`);
      if (socket.remoteAddress) lines.push(`${PEER_HEADER}: ${socket.remoteAddress}`);
      upstream.write(lines.join("\r\n") + "\r\n\r\n");
      if (head && head.length) upstream.write(head);
      upstream.pipe(socket);
      socket.pipe(upstream);
    });
    const done = () => {
      release();
      upstream.destroy();
      socket.destroy();
    };
    upstream.on("error", done);
    socket.on("error", done);
    upstream.on("close", done);
    socket.on("close", done);
  }

  return { handle, upgrade };
}

module.exports = { createProxy, forwardHeaders, stripHopByHop, staticFilePath, tryServeStatic };
