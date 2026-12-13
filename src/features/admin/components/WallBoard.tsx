"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { twClock, twClockSec, twDateTime, twDay } from "@/shared/format";
import type { ViewTile } from "@/features/admin/components/AdminView";

// 家裡的維運看板（TODO T1，2026-11-30）：Tab S9+ 立在桌上／掛牆，眼角掃一下就知道網站、部署、雷達有沒有事。
// 資料由伺服器那頁（app/admin/wall/page.tsx，沿用後台總覽的 overviewModel）給，這裡只負責「畫、定時更新、保護螢幕」：
//   - 每 60 秒 router.refresh() 重抓伺服器資料；分頁在背景（螢幕關了）不輪詢，切回來馬上抓一次
//   - 平常全是墨色、只有出事（tone=warn）才用 --warn 色（設計原則：警示色只留給「出事了」）
//   - AMOLED 防烙印：全黑底；整塊內容每 2 分鐘偏移幾 px；深夜（22:00～06:00 台灣）只留一個暗的時鐘（對比壓在大字 AA 的 3:1 剛好過）
//   - Screen Wake Lock 讓螢幕不自己關（Chrome 支援；切走再回來要重新要一次）；右上角「全螢幕」鈕按一下就收起來
// 時間一律用 shared/format 的台灣時間。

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

export default function WallBoard({
  tiles,
  alerts,
  generatedAt,
  demoFrozen = false,
}: {
  tiles: ViewTile[];
  alerts: { time: string; text: string; warn: boolean }[];
  generatedAt: number;
  /** 訪客參觀的範例（/demo/admin/wall）：資料是固定的，不定時更新、也不因為「很久沒更新」顯示警示 */
  demoFrozen?: boolean;
}) {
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
    if (demoFrozen) return;
    const tick = () => {
      if (!document.hidden) router.refresh();
    };
    const id = setInterval(tick, 60_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [router, demoFrozen]);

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

  const stale = !demoFrozen && now - generatedAt > 5 * 60_000; // 5 分鐘都沒更新成功：資料可能是舊的，狀態那一塊標出來

  // 總狀態一句話（眼角掃一下最重要的就是這個）：只看數字格有沒有 warn，不看告警列表（舊的告警會一直掛著）
  const warnCount = tiles.filter((x) => x.tone === "warn").length;
  const allGood = warnCount === 0 && !stale;
  // 重點三格大、其餘小：上次部署／自家雷達／30 天可用率最能回答「有沒有事」，訪客數是次要的
  const PRIMARY = ["上次部署", "自家雷達", "30 天可用率"];
  const primary = PRIMARY.map((l) => tiles.find((x) => x.label === l)).filter((x): x is ViewTile => Boolean(x));
  const secondary = tiles.filter((x) => !PRIMARY.includes(x.label));

  const tile = (t: ViewTile, big: boolean) => {
    const warn = t.tone === "warn";
    return (
      <div key={t.label} className={`flex flex-col min-w-0 border-t-2 pt-[1.6vmin] ${warn ? "border-(--warn)" : "border-(--border)"}`}>
        <dt className="text-[clamp(0.85rem,2vmin,1.25rem)] text-(--muted) tracking-wide">{t.label}</dt>
        <dd className={`${/[一-鿿]/.test(t.value) ? "font-sans font-light" : "font-mono"} leading-[1.05] mt-[1vmin] ${big ? "text-[clamp(2.2rem,8vmin,6rem)]" : "text-[clamp(1.6rem,5vmin,3.5rem)]"} ${warn ? "text-(--warn)" : "text-(--text)"}`}>
          {t.value}
          {t.sub && <span className="block font-sans font-light text-[clamp(0.8rem,2vmin,1.2rem)] text-(--muted) mt-[0.8vmin] leading-snug">{t.sub}</span>}
        </dd>
      </div>
    );
  };

  return (
    <div data-theme="dark" className="fixed inset-0 overflow-hidden bg-black text-(--text)">
      <div className="h-full p-[4.5vmin] flex flex-col gap-[3.5vmin] transition-transform duration-1000 ease-(--ease-ma)" style={{ transform: `translate(${shift[0]}px, ${shift[1]}px)` }}>
        <header className={night ? "flex-1 grid place-items-center" : "flex items-start justify-between gap-[3vmin] portrait:flex-col"}>
          <div>
            {/* 深夜的時鐘（2026-12-01）：原本 opacity-40，在黑底上對比只有 1.74:1，axe 會擋、早上醒來眼睛還沒適應也看不清。
                改 opacity-70＝#615f5a 3.29:1：大字（24vmin 遠超 24px）的 AA 門檻是 3:1，這是過門檻又最暗的一格（65％ 只有 2.96）。 */}
            <p className={`font-mono font-light tabular-nums leading-none tracking-tight ${night ? "text-(--muted) opacity-70 text-[24vmin]" : "text-[clamp(4rem,17vmin,11rem)]"}`}>
              {mounted ? twClock(now) : "--:--"}
            </p>
            {!night && <p className="mt-[1.4vmin] text-[clamp(1rem,2.8vmin,1.75rem)] font-light text-(--muted)">{mounted ? twDay(now) : "\u00a0"}</p>}
          </div>
          {!night && (
            <div className="text-right portrait:text-left landscape:pr-[12vmin]">
              <p className={`text-[clamp(1.5rem,5vmin,3.5rem)] font-light leading-tight ${allGood ? "text-(--text)" : "text-(--warn)"}`}>
                {allGood ? "一切正常" : stale ? "資料沒有更新" : `${warnCount} 件需要注意`}
              </p>
              <p className="mt-[1vmin] text-[clamp(0.75rem,1.7vmin,1.1rem)] font-mono text-(--muted) leading-relaxed">
                {mounted ? `更新於 ${twClockSec(generatedAt)}` : "\u00a0"}
                {stale && <span className="block text-(--warn)">超過 5 分鐘沒更新，可能是舊資料</span>}
                {!wakeSupported && <span className="block">這個瀏覽器不支援螢幕常亮</span>}
              </p>
            </div>
          )}
        </header>

        {!night && (
          <>
            <dl className="grid gap-[3vmin] grid-cols-1 landscape:grid-cols-3">{primary.map((t) => tile(t, true))}</dl>
            {secondary.length > 0 && <dl className="grid gap-[3vmin] grid-cols-2 landscape:grid-cols-4">{secondary.map((t) => tile(t, false))}</dl>}

            <section aria-labelledby="wall-alerts" className="min-h-0 mt-auto">
              <h2 id="wall-alerts" className="text-[clamp(0.7rem,1.6vmin,1rem)] font-mono tracking-[0.2em] text-(--muted) mb-[1.4vmin]">
                最近的告警 · ALERTS
              </h2>
              {alerts.length === 0 ? (
                <p className="text-[clamp(1rem,2.6vmin,1.6rem)] font-light text-(--muted)">✓ 最近沒有告警</p>
              ) : (
                <ul className="space-y-[1vmin] text-[clamp(0.95rem,2.4vmin,1.5rem)] font-light">
                  {alerts.slice(0, 4).map((a) => (
                    <li key={a.time + a.text} className={`grid grid-cols-[7.5em_1fr] gap-x-[2vmin] ${a.warn ? "text-(--warn)" : "text-(--muted)"}`}>
                      <span className="font-mono text-[0.85em] pt-[0.15em]">{twDateTime(a.time)}</span>
                      <span className="min-w-0 truncate">{a.text}</span>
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
          className="fixed top-3 right-3 h-11 pill-4/11 rounded-full border border-(--border) text-xs text-(--muted) hover:text-(--text) hover:border-(--text) transition-colors"
        >
          全螢幕
        </button>
      )}
    </div>
  );
}
