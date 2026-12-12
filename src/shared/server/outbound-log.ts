import "server-only"; // 只能在伺服器跑（寫磁碟、訂閱 undici）
import { AsyncLocalStorage } from "node:async_hooks";
import dc from "node:diagnostics_channel";
import { logFile } from "@/shared/server/data-file";
import { createJsonlLog } from "@scripts/lib/jsonl-log.js";
import { redactPath, redactText } from "@scripts/lib/log-redact.js";

// 對外請求 log（2026-12-13，使用者：「你幫我多做log，記錄伺服器各種問題以方便之後抓封包找問題～」）。
// 伺服器端每一次真的連出去的 fetch（Open-Meteo、TDX、銀行匯率、氣象署、機場看板、Spotify、Ollama…）寫一行到 logs/outbound/YYYY-MM-DD.jsonl。
//
// 做法：不包 fetch、不改 20 幾個呼叫點——訂閱 Node 內建 fetch（undici）的 diagnostics_channel：
//   undici:request:create → headers（狀態碼、ttfb）→ bodyChunkReceived（累計 bytes）→ trailers（完成）／error（失敗）
// 所以所有 fetch 自動涵蓋，不碰 Response 物件；Next 的 fetch 快取／"use cache" 命中根本沒出網，也就不會有紀錄（＝只記真的封包）。
//
// 欄位：t、host、path（不含查詢字串，像金鑰的段遮掉）、m、st（狀態碼，沒拿到回應是 0）、ms（到結束）、ttfb（到標頭）、bytes（線上收到的 body，壓縮前）、
//   err（timeout／abort／dns／refused／reset／connect-timeout／tls／network／http4xx／http5xx）、code（底層錯誤碼，例 ENOTFOUND）、msg（錯誤訊息，遮蔽過）、
//   key（live-cache 的快取 key：有＝快取過期去重抓）、try（TDX 重試第幾次，第 1 次不寫）。
// 不記：請求／回應標頭（Authorization、Cookie）、body、查詢字串（TDX、Gemini 這類 key 放查詢字串的也就不會進來）。
// 另外 live-cache 抓失敗時寫一行 ev:"fallback"（stale:true＝給了上次的舊資料，false＝畫面那塊不顯示）。
//
// 掛在 globalThis：Next 的頁面、API、instrumentation 是分開打包的，各自 import 會各有一份（見 live-cache.ts 的說明）；訂閱只能一次。
// 只在 instrumentation.ts 的 register()（正式環境）裝；OUTBOUND_LOG=0 可關。

export interface OutboundContext {
  /** live-cache 的 key（這次是快取過期去重抓） */
  key?: string;
  /** 第幾次嘗試（重試時 > 1） */
  try?: number;
}

interface ReqState {
  start: number;
  ttfb?: number;
  st: number;
  bytes: number;
  host: string;
  path: string;
  m: string;
  ctx?: OutboundContext;
}

interface UndiciRequest {
  origin?: string | URL;
  path?: string;
  method?: string;
}

type Logger = ReturnType<typeof createJsonlLog>;

interface Shared {
  als: AsyncLocalStorage<OutboundContext>;
  logger: Logger | null;
  installed: boolean;
}
const g = globalThis as { __kbsOutbound?: Shared };
const shared = (g.__kbsOutbound ??= { als: new AsyncLocalStorage<OutboundContext>(), logger: null, installed: false });

/** 在 ctx 底下跑 fn：裡面發出的 fetch 都會帶這些欄位（巢狀時合併） */
export function withOutboundContext<T>(ctx: OutboundContext, fn: () => T): T {
  return shared.als.run({ ...shared.als.getStore(), ...ctx }, fn);
}

/** 錯誤 → 類型（給統計用的短字）與底層錯誤碼 */
export function classifyError(err: unknown): { err: string; code?: string } {
  const e = err as { name?: string; code?: string; cause?: { code?: string; name?: string } } | null;
  const name = e?.name ?? "";
  const code = (typeof e?.code === "string" ? e.code : undefined) ?? e?.cause?.code;
  if (name === "TimeoutError" || e?.cause?.name === "TimeoutError") return { err: "timeout" };
  if (name === "AbortError") return { err: "abort" };
  const c = String(code ?? "");
  if (/^(ENOTFOUND|EAI_AGAIN|EAI_FAIL|EAI_NONAME|EAI_NODATA)$/.test(c)) return { err: "dns", code: c };
  if (c === "ECONNREFUSED") return { err: "refused", code: c };
  if (/^(ECONNRESET|EPIPE|UND_ERR_SOCKET|ECONNABORTED|UND_ERR_CLOSED)$/.test(c)) return { err: "reset", code: c };
  if (/^(UND_ERR_CONNECT_TIMEOUT|ETIMEDOUT|UND_ERR_HEADERS_TIMEOUT|UND_ERR_BODY_TIMEOUT)$/.test(c)) return { err: "connect-timeout", code: c };
  if (/CERT|SSL|TLS|SELF_SIGNED|UNABLE_TO_|DEPTH_ZERO|ERR_OSSL/.test(c)) return { err: "tls", code: c };
  return { err: "network", ...(c ? { code: c } : {}) };
}

function hostOf(origin: string | URL | undefined) {
  try {
    const u = new URL(String(origin));
    return u.port ? `${u.hostname}:${u.port}` : u.hostname;
  } catch {
    return String(origin ?? "?");
  }
}

const states = new WeakMap<object, ReqState>();

function finish(s: ReqState, extra: Record<string, unknown>) {
  const httpErr = s.st >= 500 ? "http5xx" : s.st >= 400 ? "http4xx" : undefined;
  shared.logger?.write({
    host: s.host,
    path: s.path,
    m: s.m,
    st: s.st,
    ms: Math.round(performance.now() - s.start),
    ...(s.ttfb !== undefined ? { ttfb: s.ttfb } : {}),
    bytes: s.bytes,
    ...(httpErr && !("err" in extra) ? { err: httpErr } : {}),
    ...extra,
    ...(s.ctx?.key ? { key: s.ctx.key } : {}),
    ...(s.ctx?.try && s.ctx.try > 1 ? { try: s.ctx.try } : {}),
  });
}

// 訂閱的處理函式：同步、只做加減與 WeakMap，不會丟例外（丟了會打斷 undici 的請求，所以整段包 try）
const onCreate = (msg: unknown) => {
  try {
    const r = (msg as { request: UndiciRequest }).request;
    states.set(r, {
      start: performance.now(),
      st: 0,
      bytes: 0,
      host: hostOf(r.origin),
      path: redactPath(r.path),
      m: String(r.method ?? "GET"),
      ctx: shared.als.getStore(),
    });
  } catch {}
};
const onHeaders = (msg: unknown) => {
  try {
    const { request, response } = msg as { request: object; response: { statusCode?: number } };
    const s = states.get(request);
    if (!s) return;
    s.st = response.statusCode ?? 0;
    s.ttfb = Math.round(performance.now() - s.start);
  } catch {}
};
const onChunk = (msg: unknown) => {
  try {
    const { request, chunk } = msg as { request: object; chunk?: { length?: number } };
    const s = states.get(request);
    if (s) s.bytes += chunk?.length ?? 0;
  } catch {}
};
const onDone = (msg: unknown) => {
  try {
    const { request } = msg as { request: object };
    const s = states.get(request);
    if (!s) return;
    states.delete(request);
    finish(s, {});
  } catch {}
};
const onError = (msg: unknown) => {
  try {
    const { request, error } = msg as { request: object; error: unknown };
    const s = states.get(request);
    if (!s) return;
    states.delete(request);
    const c = classifyError(error);
    const message = error instanceof Error ? error.message : String(error);
    finish(s, { ...c, msg: redactText(message, 300) });
  } catch {}
};

/** 給測試用：logger 換成別的（例：寫到暫存資料夾、或假的） */
export function _setOutboundLogger(logger: Logger | null) {
  shared.logger = logger;
}

/** 開始記錄（重複呼叫沒事）。回傳 logger（測試要 flush） */
export function installOutboundLog(opts: { dir?: string } = {}): Logger {
  shared.logger ??= createJsonlLog({
    dir: () => opts.dir ?? logFile("outbound"),
    keepDays: 14,
    maxDayBytes: 30 * 1024 * 1024,
    maxTotalBytes: 100 * 1024 * 1024,
  });
  if (!shared.installed) {
    shared.installed = true;
    dc.subscribe("undici:request:create", onCreate);
    dc.subscribe("undici:request:headers", onHeaders);
    dc.subscribe("undici:request:bodyChunkReceived", onChunk);
    dc.subscribe("undici:request:trailers", onDone);
    dc.subscribe("undici:request:error", onError);
  }
  return shared.logger;
}

/** 停止記錄（測試用） */
export function uninstallOutboundLog() {
  if (!shared.installed) return;
  shared.installed = false;
  dc.unsubscribe("undici:request:create", onCreate);
  dc.unsubscribe("undici:request:headers", onHeaders);
  dc.unsubscribe("undici:request:bodyChunkReceived", onChunk);
  dc.unsubscribe("undici:request:trailers", onDone);
  dc.unsubscribe("undici:request:error", onError);
}

/** live-cache 抓失敗、改給舊資料（或沒資料）時記一行 */
export function recordFallback(key: string, stale: boolean, err: unknown) {
  shared.logger?.write({ ev: "fallback", key, stale, msg: redactText(err instanceof Error ? err.message : err, 300) });
}
