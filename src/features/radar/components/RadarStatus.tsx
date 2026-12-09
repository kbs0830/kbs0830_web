"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { nf } from "@/shared/format";
import { useLocale } from "@/shared/client/use-locale";

// 自家 FR24 雷達的即時狀態（資料見 scripts/lib/radar.js、/api/radar）。
//   - RadarStatus：/flights 的一行即時狀態（id="radar"，作品頁「看即時狀態」連過來；2026-12-07 從完整區塊縮成一行）
//   - RadarBadge：首頁 About 現況卡下面的小卡，點了到 /radar（完整頁，有圖表）。/about 不放（雷達連結在足跡分頁）
// 2026-11-21 使用者：「雷達、飛行紀錄、住宿紀錄可以不用藏那麼深，FR24 自架站點是一個特色」→ 從 /flights 最下面搬上來。
// 隱私：只顯示數字跟航空公司，不放地圖、座標、涵蓋範圍（那些看得出接收器在哪）。

interface RadarSummary {
  configured: boolean;
  online?: boolean;
  aircraftNow?: number;
  today?: { unique: number; flights?: number; peak: number; airlines: { code: string; name: string; n: number }[] };
  week?: { unique: number; uptime: number | null };
  since?: string;
}


/** 每分鐘讀一次 /api/radar；分頁在背景時不讀、切回來馬上讀；離開頁面 abort */
function useRadarSummary() {
  const [data, setData] = useState<RadarSummary | null>(null);
  useEffect(() => {
    const ac = new AbortController();
    const load = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch("/api/radar", { signal: ac.signal });
        setData((await res.json()) as RadarSummary);
      } catch {
        // abort 或網路錯誤：維持原本顯示
      }
    };
    void load();
    const id = setInterval(() => void load(), 60_000);
    document.addEventListener("visibilitychange", () => void load(), { signal: ac.signal });
    return () => {
      ac.abort();
      clearInterval(id);
    };
  }, []);
  return data;
}

function Dot({ on }: { on: boolean | undefined }) {
  return <span aria-hidden className={`inline-block w-1.5 h-1.5 rounded-full shrink-0 ${on ? "bg-(--accent)" : "bg-(--border)"}`} />;
}

export default function RadarStatus({ className = "" }: { className?: string }) {
  const data = useRadarSummary();
  const en = useLocale() === "en"; // 英文頁（2026-12-02 /en/flights）
  if (data && (!data.configured || !data.today)) return null;
  const loading = !data;
  const online = data?.online;
  const today = data?.today;
  const num = (v: number | undefined) => (loading || v === undefined ? "–" : nf.format(v));
  const status = en
    ? loading ? "Loading…" : online ? `${num(data?.aircraftNow)} aircraft now, ${num(today?.unique)} today` : `Offline for now · ${num(today?.unique)} aircraft today`
    : loading ? "讀取中…" : online ? `現在 ${num(data?.aircraftNow)} 架、今天收到 ${num(today?.unique)} 架` : `暫時離線，今天收到 ${num(today?.unique)} 架`;

  // 2026-12-07（U3）：這頁的主角是航線圖，雷達縮成一行即時狀態（原本是 3 格數字＋航空公司＋兩段說明）；完整數字、圖表在 /radar。
  // 載入中也是同一行（數字是 –），資料回來不會把下面的內容往下推；雷達沒設定（configured: false）才整塊拿掉。
  return (
    <section id="radar" className={`scroll-mt-24 ${className}`} aria-label={en ? "Home radar live status" : "自家雷達即時狀態"} aria-busy={loading}>
      <Link
        href={en ? "/en/radar" : "/radar"}
        className="group flex min-h-12 flex-wrap items-center gap-x-3 gap-y-1 rounded-sm border border-(--border) px-4 py-3 transition-colors hover:border-(--accent)"
      >
        <Dot on={online} />
        <span className="font-mono text-[11px] tracking-[0.2em] text-(--accent) uppercase">{en ? "Home radar" : "自家雷達 · My Radar"}</span>
        <span className="text-xs font-light text-(--text) sm:text-sm">{status}</span>
        <span className="ml-auto whitespace-nowrap text-xs text-(--muted) transition-colors group-hover:text-(--accent)">{en ? "Full radar page →" : "完整雷達頁 →"}</span>
      </Link>
    </section>
  );
}

// 「怎麼架的 →」夾在文字中間：一定要有底線，只靠顏色區分會被 axe 的 link-in-text-block 擋（色弱分不出來）

/** 首頁 About 的小卡：還沒拿到資料或沒設定就不顯示（在首屏以下，出現時不影響 CLS） */
export function RadarBadge() {
  const data = useRadarSummary();
  const en = useLocale() === "en"; // 英文首頁（2026-12-01）；英文雷達頁 /en/radar（2026-12-02）
  if (!data?.configured || !data.today) return null;
  return (
    // 圓點放在第一行裡、跟標籤同一行置中（2026-12-08：原本對齊兩行的中線，比標籤低 8px，有雷達資料時 e2e/alignment 會抓到）；
    // 第二行縮排＝圓點 6px＋間距 12px，左緣跟標籤對齊
    <Link
      href={en ? "/en/radar" : "/radar"}
      className="group block min-w-0 p-3 border border-(--border) rounded-sm bg-(--bg) hover:border-(--accent) transition-colors"
    >
      <p className="flex items-center gap-3 text-[11px] sm:text-[10px] tracking-[0.2em] text-(--accent) uppercase font-mono">
        <Dot on={data.online} />
        {en ? "My ADS-B radar" : "自家雷達 · My Radar"}
      </p>
      <p className="pl-4.5 text-xs font-light text-(--text) group-hover:text-(--accent) transition-colors">
        {en
          ? data.online ? `Receiving · ${nf.format(data.aircraftNow ?? 0)} aircraft now · ${nf.format(data.today.unique)} aircraft today (${nf.format(data.today.flights ?? 0)} flights)` : "Offline for now"
          : data.online ? `收訊中 · 現在 ${nf.format(data.aircraftNow ?? 0)} 架 · 今天收到 ${nf.format(data.today.unique)} 架（航班 ${nf.format(data.today.flights ?? 0)}）` : "暫時離線"}
        <span className="text-(--muted) ml-1">→</span>
      </p>
    </Link>
  );
}
