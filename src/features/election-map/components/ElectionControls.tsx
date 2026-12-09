"use client";

import { useEffect, useId, useRef, useState } from "react";
import { DS, dsDef, type RefEvent } from "@/features/election-map/lib/model";
import type { State } from "@/features/election-map/lib/view";
import type { DsId, RefCase } from "@/features/election-map/lib/types";

// 控制列：選舉類型、顯示內容、年份（公投另有案件）、選項。手機上每一排都可以橫向滑動。
// 手機（< 820px，2026-12-03 健檢包 F）：320 寬時三排控制列＋選項就佔滿第一屏、看不到地圖，
// 所以收成一行「目前看的是什麼＋篩選鈕」，按了才展開（桌機一律展開，.elx-fbar 不顯示）。

export default function ElectionControls({
  s,
  events,
  cycles,
  kase,
  canFlip,
  units,
  refCase,
  onDs,
  onMetric,
  onCycle,
  onKase,
  onFlip,
  onJump,
}: {
  s: State;
  events: RefEvent[];
  cycles: string[];
  kase: string;
  canFlip: boolean;
  units: { k: string; name: string }[];
  refCase: RefCase | null;
  onDs: (id: DsId) => void;
  onMetric: (m: string) => void;
  onCycle: (c: string) => void;
  onKase: (k: string) => void;
  onFlip: (v: boolean) => void;
  onJump: (k: string) => void;
}) {
  const def = dsDef(s.ds);
  const isRef = def.kind === "referendum";
  const ev = events.find((e) => e.k === s.cyc);
  const chipRow = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const bodyId = useId();
  const metricLabel = def.metrics.find((m) => m.id === s.metric)?.label ?? "";
  const cycLabel = isRef ? `${ev?.label ?? s.cyc} 案${refCase?.no ?? ""}` : s.cyc;

  // 選到的年份捲到橫向列中間（手機上輪次很多）。只捲這一排、不用 scrollIntoView：
  // 它會連整頁一起捲（2026-12-03 量到：桌機 1280×800 一進頁面就被捲到年份那一排，頁首標題看不到）
  useEffect(() => {
    const row = chipRow.current;
    const btn = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (row && btn) row.scrollLeft = btn.offsetLeft - row.offsetLeft - (row.clientWidth - btn.offsetWidth) / 2;
  }, [s.cyc, s.ds]);

  return (
    <section className="elx-controls" aria-label="選擇資料">
      <div className="elx-fbar">
        <p>
          <b>{def.label}</b> · {cycLabel} · {metricLabel}
        </p>
        <button type="button" className="elx-filter" aria-expanded={open} aria-controls={bodyId} data-track="elx-filter" onClick={() => setOpen((o) => !o)}>
          篩選 <span aria-hidden="true">{open ? "▴" : "▾"}</span>
        </button>
      </div>
      <div id={bodyId} className="elx-cbody" data-open={open || undefined}>
      <div className="elx-row">
        <span className="elx-lab">選舉</span>
        <div className="elx-seg" role="group" aria-label="選舉類型">
          {DS.map((d) => (
            <button key={d.id} type="button" data-track={`elx-ds-${d.id}`} aria-pressed={d.id === s.ds} onClick={() => onDs(d.id)}>
              {d.label}
            </button>
          ))}
        </div>
      </div>
      <div className="elx-row">
        <span className="elx-lab">顯示</span>
        <div className="elx-seg" role="group" aria-label="顯示內容">
          {def.metrics.map((m) => (
            <button key={m.id} type="button" data-track={`elx-metric-${m.id}`} aria-pressed={m.id === s.metric} onClick={() => onMetric(m.id)}>
              {m.label}
            </button>
          ))}
        </div>
      </div>
      <div className="elx-row">
        <span className="elx-lab">年份</span>
        <div className="elx-chips" role="group" aria-label="年份" ref={chipRow}>
          {(isRef ? events.map((e) => ({ k: e.k, label: e.label })) : cycles.map((c) => ({ k: c, label: c }))).map((c) => (
            <button key={c.k} type="button" data-track={`elx-cycle-${c.k}`} aria-pressed={c.k === s.cyc} onClick={() => onCycle(c.k)}>
              {c.label}
            </button>
          ))}
        </div>
      </div>
      {isRef && ev && (
        <>
          <div className="elx-row">
            <span className="elx-lab">案件</span>
            <div className="elx-chips" role="group" aria-label="公投案件">
              {ev.cases.map((c) => (
                <button key={c.k} type="button" data-track={`elx-case-${c.k}`} aria-pressed={c.k === kase} title={c.topic} onClick={() => onKase(c.k)}>
                  案{c.no}
                </button>
              ))}
            </div>
          </div>
          {refCase && (
            <p className="elx-case">
              <b>
                {refCase.date} 案{refCase.no}
                {refCase.type === "A" ? "（憲法修正案複決）" : ""}
              </b>
              <span className={`elx-badge ${refCase.res === "Y" ? "elx-y" : "elx-n"}`}>{refCase.res === "Y" ? "通過" : "不通過"}</span>
              <br />
              {refCase.topic}
            </p>
          )}
        </>
      )}
      <div className="elx-opts">
        {!isRef && (
          <label>
            <input type="checkbox" data-track="elx-flip" checked={s.flip} disabled={!canFlip} onChange={(e) => onFlip(e.target.checked)} /> 標出與上一屆不同黨的地方
          </label>
        )}
        <label>
          跳到{" "}
          <select data-track="elx-jump" value={s.sel ?? ""} onChange={(e) => onJump(e.target.value)} aria-label="選擇縣市或鄉鎮">
            {s.sel === null && <option value="">選擇…</option>}
            {units.map((u) => (
              <option key={u.k} value={u.k}>
                {u.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      </div>
    </section>
  );
}
