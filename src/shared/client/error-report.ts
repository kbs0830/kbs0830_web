// 前端錯誤回報到 Sentry（2026-12-12，待辦「Sentry 前端錯誤收集」）：不裝 @sentry/nextjs，自己組一個 envelope 直接 POST 給 Sentry。
// 為什麼不用 SDK：新套件要部署時安裝（停站一下）、worktree／test-server 用的是正式站的 node_modules 推之前測不到，
// SDK 本身也比這整支大很多（文章 content/drafts/sentry-without-sdk.mdx 有實測數字）。
//
// 只收錯誤：window 的 error、unhandledrejection，加上 error.tsx／global-error.tsx 接到的 render 錯誤（captureError）。
// 不收：效能追蹤、Session Replay、麵包屑、cookie、使用者、IP（Sentry 專案也設了不存 IP）。
// 所有網址（頁面、stack 的檔名、訊息裡出現的網址）都去掉 ? 跟 # 後面；訊息裡的 email 換成 [email]。
// 只在正式網域（kbs0830.com、www.kbs0830.com）送；本機、test-server、CI 一律不送。同一次載入最多 5 筆、同樣的錯只送一次。
// DSN 只在 build 時由 next.config.ts 讀（.env.local 的 SENTRY_DSN），算出送件網址放進 SENTRY_ENVELOPE_URL；沒設就整個不動作。
// 這支會被 next.config.ts import（parseSentryDsn），最上層不能碰 window／document。
// error.tsx 不要直接 import 這支（會被複製進另一個 chunk），用 shared/client/capture-error.ts 的 captureError()。

import { CAPTURE_EVENT } from "./capture-error.ts"; // 相對路徑＋副檔名：next.config.ts 也會 import 這支（Node 直接跑 TS）

export type SentryTarget = {
  /** https://<host>/api/<專案>/envelope/?sentry_key=<公鑰>&sentry_version=7 */
  envelopeUrl: string;
  /** CSP connect-src 要放行的來源（https://o<組織>.ingest.de.sentry.io） */
  origin: string;
};

/** DSN → 送件網址。只用公開的部分（公鑰、主機、專案編號）；格式不對回 null＝不回報 */
export function parseSentryDsn(dsn: string | undefined): SentryTarget | null {
  if (!dsn?.trim()) return null;
  let u: URL;
  try {
    u = new URL(dsn.trim());
  } catch {
    return null;
  }
  const parts = u.pathname.split("/").filter(Boolean);
  const project = parts.pop() ?? "";
  if (u.protocol !== "https:" || !/^[\w-]+$/.test(u.username) || !/^\d+$/.test(project)) return null;
  const prefix = parts.length ? `/${parts.join("/")}` : "";
  return {
    envelopeUrl: `${u.origin}${prefix}/api/${project}/envelope/?sentry_key=${u.username}&sentry_version=7`,
    origin: u.origin,
  };
}

export const REPORT_HOSTS = ["kbs0830.com", "www.kbs0830.com"];
export const MAX_EVENTS = 5;
const MAX_FRAMES = 30;
const MAX_VALUE = 500;

/** 網址去掉 ? 與 # 後面（查詢字串、錨點可能有個人資料） */
export const scrubUrl = (url: string) => url.replace(/[?#].*$/, "");

/** 訊息裡出現的網址去掉 ? 與 # 後面、email 換成 [email]、截斷 */
export const scrubText = (s: string, max = MAX_VALUE) =>
  s
    .replace(/([a-z][\w+.-]*:\/\/[^\s?#)'"]*)[?#][^\s)'"]*/gi, "$1")
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "[email]")
    .slice(0, max);

export type Frame = { filename: string; function: string; lineno?: number; colno?: number; in_app: boolean };

const EXTENSION = /^(chrome|moz|safari(-web)?|ms-browser)-extension:/i;

/**
 * stack 字串 → Sentry 的 frames（舊的在前、最近呼叫的在最後）。盡力而為：認得 V8（Chrome、Edge）的
 * `at fn (url:1:2)`，跟 Firefox／Safari 的 `fn@url:1:2`；認不得的行略過
 */
export function parseStack(stack: string, origin: string): Frame[] {
  const frames: Frame[] = [];
  for (const raw of stack.split("\n")) {
    const line = raw.trim();
    let fn = "";
    let loc = "";
    const v8 = /^at (?:async )?(.*)$/.exec(line);
    if (v8) {
      const m = /^(.*?) \((.*)\)$/.exec(v8[1]);
      [fn, loc] = m ? [m[1], m[2]] : ["", v8[1]];
    } else {
      const at = line.indexOf("@");
      if (at < 0) continue;
      [fn, loc] = [line.slice(0, at), line.slice(at + 1)];
    }
    const m = /^(.*?)(?::(\d+))?(?::(\d+))?$/.exec(loc);
    const file = m?.[1] ?? "";
    if (!/^[a-z][\w+.-]*:|^\//i.test(file)) continue; // <anonymous>、native、eval 這類沒有檔案的不收
    const filename = scrubUrl(file);
    frames.push({
      filename,
      function: fn.replace(/^new /, "") || "?",
      ...(m?.[2] && { lineno: Number(m[2]) }),
      ...(m?.[3] && { colno: Number(m[3]) }),
      in_app: filename.startsWith(origin),
    });
  }
  return frames.slice(0, MAX_FRAMES).reverse();
}

export type ErrorInput = {
  error?: unknown;
  /** ErrorEvent 的 message（沒有 error 物件時用，例如跨網域的 Script error.） */
  message?: string;
  filename?: string;
  lineno?: number;
  colno?: number;
  mechanism: "onerror" | "onunhandledrejection" | "boundary";
  /** 伺服器端 render 錯誤的 digest（error.tsx 拿得到，訊息本身被 Next 換成通用句子） */
  digest?: string;
};

type Ctx = { origin: string; pathname: string; userAgent: string; release: string; now: number; eventId: string };

/** 錯誤 → Sentry event；該忽略的（瀏覽器外掛、Script error.、ResizeObserver loop、空的）回 null */
export function toEvent(input: ErrorInput, ctx: Ctx) {
  const err = input.error;
  let type = "Error";
  let value = "";
  let stack = "";
  if (err && typeof err === "object" && "message" in err) {
    const e = err as { name?: unknown; message?: unknown; stack?: unknown };
    type = typeof e.name === "string" && e.name ? e.name : "Error";
    value = String(e.message ?? "");
    stack = typeof e.stack === "string" ? e.stack : "";
  } else if (err !== undefined && err !== null) {
    type = input.mechanism === "onunhandledrejection" ? "UnhandledRejection" : "Error";
    try {
      value = typeof err === "string" ? err : String(JSON.stringify(err));
    } catch {
      value = String(err);
    }
  }
  if (!value && input.message) {
    // ErrorEvent.message 長這樣：「Uncaught TypeError: x is not a function」
    const m = /^(?:Uncaught )?(?:([A-Z]\w*(?:Error|Exception)): )?([\s\S]*)$/.exec(input.message);
    if (m?.[1]) type = m[1];
    value = m?.[2] ?? input.message;
  }
  let frames = stack ? parseStack(stack, ctx.origin) : [];
  if (!frames.length && input.filename) {
    const filename = scrubUrl(input.filename);
    frames = [{ filename, function: "?", ...(input.lineno && { lineno: input.lineno }), ...(input.colno && { colno: input.colno }), in_app: filename.startsWith(ctx.origin) }];
  }
  if (!value && !frames.length) return null;
  if (/^Script error\.?$/.test(value) && !frames.length) return null; // 跨網域腳本，瀏覽器什麼都不給
  if (/ResizeObserver loop/.test(value)) return null; // 瀏覽器的良性警告
  if (frames.some((f) => EXTENSION.test(f.filename)) || (input.filename && EXTENSION.test(input.filename))) return null;

  return {
    event_id: ctx.eventId,
    timestamp: ctx.now / 1000,
    platform: "javascript",
    level: "error",
    release: ctx.release || undefined,
    environment: "production",
    request: { url: ctx.origin + ctx.pathname, headers: { "User-Agent": ctx.userAgent } },
    tags: { path: ctx.pathname, ...(input.digest && { digest: input.digest }) },
    exception: {
      values: [
        {
          type: scrubText(type, 100),
          value: scrubText(value),
          ...(frames.length && { stacktrace: { frames } }),
          mechanism: { type: input.mechanism, handled: input.mechanism === "boundary" },
        },
      ],
    },
    sdk: { name: "kbs0830.error-report", version: "1.0.0" },
  };
}

export type SentryEvent = NonNullable<ReturnType<typeof toEvent>>;

/** Sentry envelope：一行 envelope header、一行 item header、一行 event JSON */
export const toEnvelope = (ev: SentryEvent, sentAt: string) =>
  `${JSON.stringify({ event_id: ev.event_id, sent_at: sentAt })}\n${JSON.stringify({ type: "event" })}\n${JSON.stringify(ev)}\n`;

/** 同一個錯算同一個：類型＋訊息＋最近一層的檔名與行號 */
const keyOf = (ev: SentryEvent) => {
  const ex = ev.exception.values[0];
  const top = ex.stacktrace?.frames.at(-1);
  return `${ex.type}|${ex.value}|${top ? `${top.filename}:${top.lineno ?? ""}` : ""}`;
};

/** 去重＋上限的回報器（測試直接用這個，install 時接上真的 fetch） */
export function createReporter(opts: {
  envelopeUrl: string;
  send: (url: string, body: string) => void;
  ctx: () => Omit<Ctx, "now" | "eventId">;
  now?: () => number;
  eventId?: () => string;
  max?: number;
}) {
  const seen = new Set<string>();
  let sent = 0;
  return (input: ErrorInput): boolean => {
    if (sent >= (opts.max ?? MAX_EVENTS)) return false;
    const now = opts.now?.() ?? Date.now();
    const ev = toEvent(input, { ...opts.ctx(), now, eventId: opts.eventId?.() ?? newEventId() });
    if (!ev) return false;
    const key = keyOf(ev);
    if (seen.has(key)) return false;
    seen.add(key);
    sent++;
    opts.send(opts.envelopeUrl, toEnvelope(ev, new Date(now).toISOString()));
    return true;
  };
}

const newEventId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID().replaceAll("-", "")
    : Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join("");

/** 只有正式網域（https）才回報 */
export const shouldReport = (loc: { protocol: string; hostname: string }) => loc.protocol === "https:" && REPORT_HOSTS.includes(loc.hostname);

let capture: ((input: ErrorInput) => boolean) | null = null;

/** 掛上全域監聽（一次載入只掛一次、不拆：global-error 換掉整個 layout 之後也要能回報）。沒有送件網址或不是正式網域就什麼都不做 */
export function installErrorReporter(envelopeUrl: string, release: string) {
  if (capture || !envelopeUrl || !shouldReport(location)) return;
  capture = createReporter({
    envelopeUrl,
    // fetch 不用 sendBeacon：sendBeacon 一律帶 cookie（credentials: include），fetch 可以 omit；
    // Referer 只給來源（Sentry 的 Allowed Domains 要看），不給路徑。text/plain 是 simple request，不會多一次 preflight
    send: (url, body) => void fetch(url, { method: "POST", body, keepalive: true, credentials: "omit", referrerPolicy: "origin" }).catch(() => {}),
    ctx: () => ({ origin: location.origin, pathname: location.pathname, userAgent: navigator.userAgent, release }),
  });
  addEventListener("error", (e) => {
    if (e instanceof ErrorEvent) capture?.({ error: e.error, message: e.message, filename: e.filename, lineno: e.lineno, colno: e.colno, mechanism: "onerror" });
  });
  addEventListener("unhandledrejection", (e) => capture?.({ error: e.reason, mechanism: "onunhandledrejection" }));
  // error.tsx／global-error.tsx 接到的 render 錯誤（React 接住的錯不會到 window 的 error 事件），經 shared/client/capture-error.ts 的事件傳過來
  addEventListener(CAPTURE_EVENT, (e) => {
    const error = (e as CustomEvent<{ digest?: unknown } | undefined>).detail;
    capture?.({ error, mechanism: "boundary", digest: typeof error?.digest === "string" ? error.digest : undefined });
  });
}
