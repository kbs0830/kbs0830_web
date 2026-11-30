"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { twClock, twClockSec } from "@/lib/format";
import type { ViewTile } from "@/components/admin/AdminView";

// 家裡的維運看板（TODO T1，2026-11-30）：Tab S9+ 立在桌上／掛牆，眼角掃一下就知道網站、部署、雷達有沒有事。
// 資料由伺服器那頁（app/admin/wall/page.tsx，沿用後台總覽的 overviewModel）給，這裡只負責「畫、定時更新、保護螢幕」：
//   - 每 60 秒 router.refresh() 重抓伺服器資料；分頁在背景（螢幕關了）不輪詢，切回來馬上抓一次
//   - 平常全是墨色、只有出事（tone=warn）才用 --warn 色（設計原則：警示色只留給「出事了」）
//   - AMOLED 防烙印：全黑底；整塊內容每 2 分鐘偏移幾 px；深夜（22:00～06:00 台灣）只留一個很暗的時鐘
//   - Screen Wake Lock 讓螢幕不自己關（Chrome 支援；切走再回來要重新要一次）；右上角「全螢幕」鈕按一下就收起來
// 時間一律用 lib/format 的台灣時間。

const SHIFTS: [number, number][] = [[0, 0], [10, 6], [-8, 10], [6, -10], [-10, -6], [12, -2], [-12, 2], [2, 12], [-2, -12]];
const noop = () => () => {};

function useNow(intervalMs: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

export default function WallBoard({ tiles, alerts, generatedAt }: { tiles: ViewTile[]; alerts: { time: string; text: string; warn: boolean }[]; generatedAt: number }) {
  const router = useRouter();
  const now = useNow(10_000);
  // 台灣現在幾點（用 Intl 取小時，不自己加 8 小時）
  const hour = Number(twClock(now).slice(0, 2));
  const night = hour >= 22 || hour < 6;
  const shift = SHIFTS[Math.floor(now / 120_000) % SHIFTS.length];
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const [fullscreen, setFullscreen] = useState(false);
  const wakeSupported = useSyncExternalStore(noop, () => "wakeLock" in navigator, () => true);
  const [, setWake] = useState<"on" | "off">("off");
  const sentinel = useRef<WakeLockSentinel | null>(null);

  // 定時更新
  useEffect(() => {
    const tick = () => {
      if (!document.hidden) router.refresh();
    };
    const id = setInterval(tick, 60_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [router]);

  // 螢幕不關
  useEffect(() => {
    if (!wakeSupported) return;
    let cancelled = false;
    const request = async () => {
      try {
        const s = await navigator.wakeLock.request("screen");
        if (cancelled) {
          void s.release();
          return;
        }
        sentinel.current = s;
        setWake("on");
        s.addEventListener("release", () => setWake("off"));
      } catch {
        setWake("off"); // 省電模式或沒電時會被拒絕，不影響看板本身
      }
    };
    void request();
    const onVisible = () => {
      if (document.visibilityState === "visible") void request();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      void sentinel.current?.release();
    };
  }, [wakeSupported]);

  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const stale = now - generatedAt > 5 * 60_000; // 5 分鐘都沒更新成功：資料可能是舊的，時鐘旁邊標出來

  return (
    <div data-theme="dark" className="fixed inset-0 overflow-hidden bg-black text-(--text)">
      <div className="h-full p-8 sm:p-12 flex flex-col gap-8 transition-transform duration-1000 ease-(--ease-ma)" style={{ transform: `translate(${shift[0]}px, ${shift[1]}px)` }}>
        <header className="flex items-baseline justify-between gap-6">
          <p className={`font-mono tabular-nums leading-none ${night ? "text-(--muted) opacity-40 text-[22vmin] m-auto" : "text-6xl sm:text-7xl"}`} aria-live="off">
            {mounted ? twClock(now) : "--:--"}
          </p>
          {!night && (
            <p className="text-xs font-mono text-(--muted) text-right leading-relaxed">
              {mounted && `更新於 ${twClockSec(generatedAt)}`}
              {stale && <span className="block text-(--warn)">超過 5 分鐘沒更新，資料可能是舊的</span>}
              {!wakeSupported && <span className="block">這個瀏覽器不支援螢幕常亮</span>}
            </p>
          )}
        </header>

        {!night && (
          <>
            <dl className="grid grid-cols-[repeat(auto-fit,minmax(14rem,1fr))] gap-4 sm:gap-6">
              {tiles.map((t) => (
                <div key={t.label} className="flex flex-col-reverse gap-1 border-l-2 border-(--border) pl-4">
                  <dt className="text-sm text-(--muted) tracking-wide">{t.label}</dt>
                  <dd className={`font-mono text-4xl sm:text-5xl leading-tight ${t.tone === "warn" ? "text-(--warn)" : "text-(--text)"}`}>
                    {t.value}
                    {t.sub && <span className="block text-sm text-(--muted) mt-1">{t.sub}</span>}
                  </dd>
                </div>
              ))}
            </dl>

            <section aria-labelledby="wall-alerts" className="min-h-0">
              <h2 id="wall-alerts" className="text-xs font-mono tracking-[0.2em] text-(--muted) mb-3">
                最近的告警 · Alerts
              </h2>
              {alerts.length === 0 ? (
                <p className="text-lg font-light text-(--muted)">最近沒有告警。</p>
              ) : (
                <ul className="space-y-1.5 text-lg font-light">
                  {alerts.map((a) => (
                    <li key={a.time + a.text} className={a.warn ? "text-(--warn)" : "text-(--muted)"}>
                      <span className="font-mono text-sm mr-3">{twClock(a.time)}</span>
                      {a.text}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>

      {!fullscreen && (
        <button
          type="button"
          onClick={() => void document.documentElement.requestFullscreen().catch(() => {})}
          className="fixed top-3 right-3 h-11 px-4 rounded-full border border-(--border) text-xs text-(--muted) hover:text-(--text) hover:border-(--text) transition-colors"
        >
          全螢幕
        </button>
      )}
    </div>
  );
}
