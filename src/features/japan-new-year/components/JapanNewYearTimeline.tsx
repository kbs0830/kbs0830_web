"use client";

import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { NyKind, NyStatus } from "@/features/japan-new-year/lib/japan-new-year";
import { scrollBehavior } from "@/shared/client/motion";
import { peekAnswer } from "@/shared/tool-kit/answer-in-view";

// 日本年末年始的「日期 × 業別」時間軸（2026-12-06，全站 UI/UX 健檢包 D）。
// 格子、標籤、每天的細節都是 JapanNewYearBody（Server Component）算好傳進來的；這裡只管「選了哪一天」：
//   - 點日期（或該欄任一格）展開那天的細節；再點一次收起
//   - 沒選的日子面板是 hidden="until-found"：內容都在 HTML 裡（搜尋引擎、Ctrl+F 找得到），找到時 beforematch 自動選那天
//   - 網址 #d1231 這類舊錨點直接打開那一天（2026-12-02 版是一天一張卡，id 沿用）

export interface NyTimelineDay {
  id: string;
  md: string;
  /** 日期下面的小字：中文「二」、英文「Dec Tue」（英文日期只放日，月份放小字，320px 才放得下） */
  week: string;
  tag?: string;
}
export interface NyTimelineCell {
  s: NyStatus;
  kind: NyKind;
  note?: string;
  /** 給螢幕閱讀器的完整說明（日期＋業別＋狀態＋資料類型） */
  sr: string;
}
export interface NyTimelineRow {
  id: string;
  label: string;
  note?: string;
  cells: NyTimelineCell[];
}

const CELL_CLS: Record<NyStatus, string> = {
  closed: "bg-(--text) text-(--bg) border border-(--text)",
  open: "bg-(--bg) text-(--text) border border-(--border)",
  mostly: "bg-(--bg) text-(--text) border border-(--accent)",
  changed: "bg-(--surface) text-(--text) border border-(--border)",
  unknown: "bg-transparent text-(--muted) border border-dashed border-(--border)",
};
/** 格子右上角的小記號：今年官方／法令＝●、去年公告＝○；請查官方的格子本身就寫「看公告」，不再加記號。
 *  記號跟著格子的字色，不用 accent（2026-12-13 模式 3：accent 圓點看起來像另一顆可點的東西）——● 實心／○ 空心靠形狀分 */
const KIND_MARK: Record<NyKind, string> = { official: "●", lastYear: "○", check: "" };

const subscribeHash = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};
const readHash = () => decodeURIComponent(location.hash.slice(1));

export default function JapanNewYearTimeline({
  days,
  rows,
  status,
  panels,
  hint,
  label,
  legend,
}: {
  days: NyTimelineDay[];
  rows: NyTimelineRow[];
  status: Record<NyStatus, string>;
  panels: ReactNode[];
  hint: string;
  label: string;
  /** 圖例：狀態的完整說明、兩種記號的意思（整頁只說一次，格子上只放記號） */
  legend: { status: Record<NyStatus, string>; official: string; lastYear: string; officialTag: string; lastYearTag: string; title: string };
}) {
  const hash = useSyncExternalStore(subscribeHash, readHash, () => "");
  // undefined＝還沒點過（看網址 hash）；null＝點過又收起
  const [picked, setPicked] = useState<number | null | undefined>(undefined);
  const fromHash = days.findIndex((d) => d.id === hash);
  const active = picked === undefined ? (fromHash >= 0 ? fromHash : null) : picked;
  const [switched, setSwitched] = useState(false);
  const panelRefs = useRef<(HTMLDivElement | null)[]>([]);

  // 點了日期，細節在時間軸＋圖例下面，手機上常在畫面外（稽核模式 1，2026-12-13）：展開後細節開頭不在畫面上就捲到約 1/3 高，
  // 時間軸還留一截可以接著點別天。只在使用者點的時候捲（網址 #d1231 打開時瀏覽器自己會捲）
  const [reveal, setReveal] = useState(0);
  const choose = (i: number) => {
    setPicked(active === i ? null : i);
    setSwitched(true);
    if (active !== i) setReveal((n) => n + 1);
  };
  const peek = useEffectEvent(() => {
    if (active !== null) peekAnswer(panelRefs.current[active], scrollBehavior());
  });
  useEffect(() => {
    if (reveal) peek();
  }, [reveal]);

  // React 的 hidden 只接受 boolean，until-found 自己補（同 shared/ui/Tabs.tsx）
  useEffect(() => {
    const cleanups: (() => void)[] = [];
    panelRefs.current.forEach((el, i) => {
      if (!el || i === active) return;
      el.setAttribute("hidden", "until-found");
      const onMatch = () => setPicked(i);
      el.addEventListener("beforematch", onMatch);
      cleanups.push(() => el.removeEventListener("beforematch", onMatch));
    });
    return () => cleanups.forEach((c) => c());
  }, [active]);

  const gridCols = "grid grid-cols-6 gap-0.5 sm:grid-cols-[9rem_repeat(6,minmax(0,1fr))]";

  return (
    <div>
      <div role="group" aria-label={label} data-ny-timeline>
        {/* 日期列：每一欄一顆按鈕（≥ 44px 高）；沒選的也有淡底線，一眼看得出是一排可以點的分頁（2026-12-13 模式 3） */}
        <div className={gridCols}>
          <span aria-hidden className="hidden sm:block" />
          {days.map((d, i) => {
            const on = active === i;
            return (
              <button
                key={d.id}
                type="button"
                data-ny-day={d.id}
                aria-pressed={on}
                aria-controls={d.id}
                onClick={() => choose(i)}
                className={`flex min-h-11 min-w-0 flex-col items-center justify-center rounded-sm border-b-2 px-0 py-1 transition-colors ${
                  on ? "border-(--accent) text-(--accent)" : "border-(--border) text-(--text) hover:border-(--accent) hover:text-(--accent)"
                }`}
              >
                <span className="font-mono text-[13px] leading-none">{d.md}</span>
                {/* 英文「Dec Tue」拆兩行，320px 一欄約 43px 才不會跟隔壁黏在一起 */}
                {d.week.split(" ").map((w) => (
                  <span key={w} className="mt-1 block text-[11px] leading-none text-(--muted)">{w}</span>
                ))}
              </button>
            );
          })}
        </div>

        <ul className="mt-2 grid gap-2.5 sm:gap-1">
          {rows.map((r) => (
            <li key={r.id} data-ny-row={r.id} className={`${gridCols} items-center`}>
              <div className="col-span-6 min-w-0 sm:col-span-1 sm:pr-2">
                <span className="text-sm font-normal text-(--text)">{r.label}</span>
                {r.note && <span className="ml-2 text-[11px] font-light text-(--muted) sm:ml-0 sm:block sm:leading-snug">{r.note}</span>}
              </div>
              {r.cells.map((c, i) => (
                <button
                  key={days[i].id}
                  type="button"
                  tabIndex={-1}
                  data-ny-cell={c.s}
                  onClick={() => choose(i)}
                  className={`relative flex min-h-11 min-w-0 flex-col items-center justify-center rounded-sm px-0.5 text-center leading-none ${CELL_CLS[c.s]} ${
                    active === i ? "ring-2 ring-(--accent) ring-offset-1 ring-offset-(--bg)" : ""
                  }`}
                >
                  <span aria-hidden className="text-[11px] tracking-tight sm:text-[12px]">{status[c.s]}</span>
                  {c.note && <span aria-hidden className="mt-0.5 font-mono text-[10px] opacity-80">{c.note}</span>}
                  {KIND_MARK[c.kind] && (
                    <span aria-hidden className="absolute right-0.5 top-0.5 text-[8px] leading-none">
                      {KIND_MARK[c.kind]}
                    </span>
                  )}
                  <span className="sr-only">{c.sr}</span>
                </button>
              ))}
            </li>
          ))}
        </ul>
      </div>

      <ul aria-label={legend.title} className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] font-light text-(--muted)">
        {(["closed", "open", "mostly", "changed", "unknown"] as const).map((s) => (
          <li key={s} className="flex items-center gap-1.5">
            <span aria-hidden className={`inline-flex h-4 min-w-7 items-center justify-center rounded-sm px-1 text-[10px] leading-none ${CELL_CLS[s]}`}>{status[s]}</span>
            {legend.status[s]}
          </li>
        ))}
        {/* 圖例的記號用 CSS 形狀：實心圓＝今年官方、粗框空心圈＝去年公告，不靠色差也分得出來（格子裡的 ●○ 太小，圖例才放大說明） */}
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="inline-block size-2.5 shrink-0 rounded-full bg-(--text)" />
          <span className="font-normal text-(--text)">{legend.officialTag}</span>
          {legend.official}
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="inline-block size-2.5 shrink-0 rounded-full border-2 border-(--text) bg-transparent" />
          <span className="font-normal text-(--text)">{legend.lastYearTag}</span>
          {legend.lastYear}
        </li>
      </ul>

      <div className="mt-6">
        {active === null && <p className="text-sm font-light text-(--muted)">{hint}</p>}
        {panels.map((p, i) => (
          <div
            key={days[i].id}
            id={days[i].id}
            ref={(el) => {
              panelRefs.current[i] = el;
            }}
            hidden={active !== i}
            data-ny-panel={days[i].id}
            className={`scroll-mt-20 ${switched && active === i ? "enter-fade [--enter-duration:0.4s]" : ""}`}
          >
            {p}
          </div>
        ))}
      </div>
    </div>
  );
}
