import { dwellBucket, MAX_BATCH, MAX_ERRORS_PER_TAB, MSG_MAX, SCROLL_STEPS, usagePath } from "@/features/stats/lib/usage-shared";
import { TRACK_EVENT } from "@/shared/client/track";
import { isNotMe } from "@/features/stats/lib/not-me";

// 匿名使用數據的追蹤程式（2026-12-04）。UsageTracker.tsx 在 requestIdleCallback 之後才動態載入這支，不影響 LCP／INP。
// 沒有 cookie、沒有 localStorage、沒有任何識別碼：狀態只放在這個 module 的變數裡，換頁重載就清空。
// 伺服器只拿到「哪一頁、什麼事、一次」，存成每天的總數（features/stats/lib/usage-events.ts）。
type Ev = (string | number)[];

let path = "";
const queue: Ev[] = [];
let sentScroll = 0; // 這次瀏覽已經回報到哪個門檻（25／50／75／100 各一次）
let visibleMs = 0;
let since = 0; // 看得見的這一段從什麼時候開始（0＝現在看不見）
let dwellSent = false;
let errors = 0;
let ticking = false;
let started = false;

const push = (e: Ev) => {
  if (!path || isNotMe()) return; // 後台、直播畫面、站長自己的裝置（kbs-not-me）都不算
  // 背景分頁不送：看不見的時候只在「變成看不見的那一刻」整批送出（flush(true)）
  queue.push(e);
  if (queue.length >= MAX_BATCH && !document.hidden) flush();
};

function flush(force = false) {
  if (!queue.length || (document.hidden && !force)) return;
  navigator.sendBeacon("/api/events", JSON.stringify({ e: queue.splice(0, MAX_BATCH) }));
  if (queue.length) flush(force);
}

function endView() {
  if (!path || dwellSent) return;
  const total = visibleMs + (since ? performance.now() - since : 0);
  dwellSent = true;
  push(["d", path, dwellBucket(total)]);
}

function onScroll() {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => {
    ticking = false;
    const el = document.documentElement;
    const room = el.scrollHeight - innerHeight;
    if (room < 200) return; // 一屏就看完的頁面沒有「捲到哪」可言，不然每頁都會是 100%
    const pct = ((scrollY + innerHeight) / el.scrollHeight) * 100;
    for (const step of SCROLL_STEPS) {
      if (step > sentScroll && pct >= step - 1) {
        sentScroll = step;
        push(["s", path, step]);
      }
    }
  });
}

const clean = (s: string) =>
  s
    .replace(/(https?:\/\/[^\s?#)'"]*)[?#][^\s)'"]*/g, "$1") // 網址的 ? 與 # 後面都拿掉
    .replace(/\S+@\S+/g, "[email]")
    .slice(0, MSG_MAX);

const browser = () => {
  const ua = navigator.userAgent;
  return /Firefox|FxiOS/.test(ua) ? "f" : /Edg|OPR|Opera/.test(ua) ? "o" : /Chrome|CriOS/.test(ua) ? "c" : /Safari/.test(ua) ? "s" : "o";
};

function onError(msg: string, file?: string, line?: number) {
  if (errors >= MAX_ERRORS_PER_TAB || !msg || msg === "Script error.") return;
  if (file && /^(chrome|moz|safari-web)-extension:/.test(file)) return; // 瀏覽器外掛的錯不是網站的
  errors++;
  let where = "";
  try {
    if (file) where = `${new URL(file, location.href).pathname}${line ? `:${line}` : ""}`.slice(0, 100);
  } catch {}
  push(["x", path, clean(msg), where, browser()]);
}

function onVisibility() {
  if (document.hidden) {
    if (since) visibleMs += performance.now() - since;
    since = 0;
    endView();
    flush(true);
  } else if (!since) since = performance.now();
}

/** 每換一頁（含站內換頁）呼叫一次。第一次呼叫才掛上全域監聽 */
export function pageview(pathname: string) {
  if (started) {
    endView(); // 站內換頁：上一頁的停留時間也要算
    if (!document.hidden) flush();
  }
  path = document.querySelector("[data-not-found]") ? "/404" : usagePath(pathname);
  sentScroll = 0;
  visibleMs = 0;
  since = document.hidden ? 0 : performance.now();
  dwellSent = false;
  if (started) return;
  started = true;
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("click", (e) => {
    const raw = (e.target as Element | null)?.closest?.("[data-track]")?.getAttribute("data-track");
    // 名稱轉小寫、不合法字元換成 -（伺服器只收 [a-z0-9._:-]、最長 40）；元件可以直接把 id／key 接進名稱
    const name = raw?.toLowerCase().replace(/[^a-z0-9._:-]/g, "-").slice(0, 40);
    if (name) push(["c", path, name]);
  }, true);
  addEventListener("error", (e) => onError(e.message, e.filename, e.lineno));
  addEventListener("unhandledrejection", (e) => onError(String(e.reason?.message ?? e.reason ?? "")));
  addEventListener(TRACK_EVENT, (e) => push([(e as CustomEvent<Ev>).detail[0], path, ...(e as CustomEvent<Ev>).detail.slice(1)]));
  document.addEventListener("visibilitychange", onVisibility);
  addEventListener("pagehide", () => {
    endView();
    flush(true);
  });
  // 從上一頁快取（bfcache）整頁回來：算新的一次瀏覽
  addEventListener("pageshow", (e) => {
    if (e.persisted) pageview(location.pathname);
  });
  onScroll();
}

/** 換到不收的頁面（後台、直播畫面）：把上一頁收尾，之後的事件都不記 */
export function leave() {
  endView();
  flush();
  path = "";
}
