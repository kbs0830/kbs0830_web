"use client";

import Link from "next/link";
import { nf } from "@/shared/format";
import { useJson } from "@/shared/client/hooks";
import { Tiles } from "@/shared/ui/StatCharts";
import RadarHourly from "@/features/radar/components/RadarHourly";

// 「自架 FR24 雷達站」作品頁的首圖（TODO M14，2026-11-26 使用者選 A）：原本是一張雷達頁的截圖，
// 上面被裁掉一截、字小到讀不到。改成直接放真的數字跟「一天的節奏」長條圖，每次打開都是現在的資料。
// 作品頁是 ensureStatic（不存在的網址才會 404）的完全靜態頁，不能在 server 串流即時資料 → 由瀏覽器抓 /api/radar?hours=1。
// 載入前先佔好同樣的高度（不會版面位移）；抓不到就整塊收掉。隱私同 /radar：只有數字跟時段。
//
// 2026-12-02（改版 R6）：首頁作品卡（RadarCardChart）也用同一份內容（RadarSnapshotBody），兩邊的數字、長條圖、措辭一致；
// 這支只負責作品頁的外框，卡片的外框在 RadarCardChart。

export type RadarSnapshotData = {
  configured: boolean;
  online?: boolean;
  aircraftNow?: number;
  today?: { unique: number; flights?: number; peak: number };
  week?: { unique: number; uptime: number | null };
  hours?: (number | null)[];
};

/** 狀態那一行：收訊中幾架／離線／讀取中 */
export function RadarStatusLine({ d, en = false }: { d: RadarSnapshotData | null; en?: boolean }) {
  return (
    <p className="flex items-center gap-2 text-xs font-mono text-(--muted)">
      <span aria-hidden className={`inline-block w-1.5 h-1.5 rounded-full ${d?.online ? "bg-(--accent)" : "bg-(--border)"}`} />
      {!d
        ? en ? "Loading…" : "讀取中…"
        : d.online
          ? en ? `Receiving · ${nf.format(d.aircraftNow ?? 0)} aircraft now` : `收訊中 · 現在 ${nf.format(d.aircraftNow ?? 0)} 架`
          : en ? "Offline for now" : "暫時離線 · Offline"}
    </p>
  );
}

/**
 * 數字格＋「一天的節奏」長條圖。compact：首頁作品卡（16:9 的框，不能點 → 不放說明的 ? 按鈕；長條圖吃掉剩下的高度）
 */
export function RadarSnapshotBody({
  d,
  en = false,
  compact = false,
}: {
  d: RadarSnapshotData & { hours: (number | null)[] };
  en?: boolean;
  compact?: boolean;
}) {
  const items: [string, string, string?][] = [
    [
      en ? nf.format(d.today?.unique ?? 0) : `${nf.format(d.today?.unique ?? 0)} 架`,
      en ? `Aircraft today · ${nf.format(d.today?.flights ?? 0)} flights` : `今天收到 · 航班 ${nf.format(d.today?.flights ?? 0)}`,
    ],
    [en ? nf.format(d.today?.peak ?? 0) : `${nf.format(d.today?.peak ?? 0)} 架`, en ? "Peak at once" : "今天最多同時 · Peak"],
    [
      en ? nf.format(d.week?.unique ?? 0) : `${nf.format(d.week?.unique ?? 0)} 架次`,
      en ? "7 days" : "近 7 天 · 7 days",
      "每天收到幾架不同的飛機，7 天加起來。同一架飛機隔天又飛過會再算一次，所以叫「架次」。",
    ],
    [
      d.week?.uptime != null ? `${d.week.uptime}%` : "–",
      en ? "Uptime" : "在線率 · Uptime",
      "網站每 5 秒問一次接收器，近 7 天裡有回應、而且有在接收訊號的比例。",
    ],
  ];
  const label = en ? "Daily rhythm" : "一天的節奏 · Hourly";
  // 說明（?）只有作品頁有：英文作品頁目前放截圖（ProjectDetailView），卡片版不能點
  if (!compact) {
    return (
      <>
        {/* Tiles 本身 mb-12 是給整頁用的，框框裡收小一點 */}
        <div className="[&>dl]:mb-8">
          <Tiles idPrefix="snap" items={items} />
        </div>
        <p className="text-xs text-(--accent) font-mono tracking-[0.15em] mb-3">{label}</p>
        <RadarHourly hours={d.hours} height="h-28 sm:h-36" en={en} />
      </>
    );
  }
  return (
    <>
      {/* 卡片版：同一組數字，格子收小、四格一排；標籤只留短的那半（框只有 16:9，兩行標籤會把長條圖擠掉）。
          框比 28rem 窄（768～1023px 兩欄時卡片約 350px 寬、圖只有 205px 高）四格會換行把長條圖擠掉 → 收起來，
          「今天幾架」改在狀態列右邊（RadarCardChart）。外框要是 @container */}
      <div className="hidden @md:block mt-4 [&>dl]:mb-0 [&_dl>div]:px-3 [&_dl>div]:py-2 [&_dd]:text-[15px] [&_dd]:mb-0.5">
        <Tiles idPrefix="card-snap" items={items.map(([v, l]) => [v, l.split(" · ")[0]])} />
      </div>
      <div className="flex-1 min-h-0 flex flex-col pt-4">
        <p className="text-[11px] text-(--accent) font-mono tracking-[0.15em] mb-2">{label}</p>
        <div className="flex-1 min-h-0 [&>figure]:h-full [&>figure]:flex [&>figure]:flex-col [&_svg]:flex-1 [&_svg]:min-h-0">
          <RadarHourly hours={d.hours} height="h-0" en={en} sparse />
        </div>
      </div>
    </>
  );
}

export default function RadarSnapshot() {
  const d = useJson<RadarSnapshotData>("/api/radar?hours=1");
  if (d === "error" || (d && (!d.configured || !d.hours))) return null;

  return (
    // min-h＝載入後的實際高度（手機 441px、桌機 407px，2026-11-30 量）：原本 20rem（320px）太矮，資料到了把下面的說明往下推（A21s CLS 0.026）
    <div className="mb-10 border border-(--border) rounded-sm bg-(--bg) p-5 sm:p-7 min-h-[441px] sm:min-h-[407px]" aria-busy={!d}>
      <div className="flex items-baseline justify-between gap-4 mb-5">
        <RadarStatusLine d={d} />
        <Link href="/radar" className="text-xs font-mono text-(--accent) hover:underline underline-offset-4 py-1 -my-1">
          即時狀態 →
        </Link>
      </div>
      {d && d.hours ? <RadarSnapshotBody d={{ ...d, hours: d.hours }} /> : null}
    </div>
  );
}
