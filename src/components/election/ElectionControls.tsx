"use client";

import { useEffect, useRef } from "react";
import { DS, dsDef, type RefEvent } from "@/lib/election/model";
import type { State } from "@/lib/election/view";
import type { DsId, RefCase } from "@/lib/election/types";

// 控制列：選舉類型、顯示內容、年份（公投另有案件）、選項。手機上每一排都可以橫向滑動。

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

  // 選到的年份捲到橫向列中間（手機上輪次很多）
  useEffect(() => {
    chipRow.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [s.cyc, s.ds]);

  return (
    <section className="elx-controls" aria-label="選擇資料">
      <div className="elx-row">
        <span className="elx-lab">選舉</span>
        <div className="elx-seg" role="group" aria-label="選舉類型">
          {DS.map((d) => (
            <button key={d.id} type="button" aria-pressed={d.id === s.ds} onClick={() => onDs(d.id)}>
              {d.label}
            </button>
          ))}
        </div>
      </div>
      <div className="elx-row">
        <span className="elx-lab">顯示</span>
        <div className="elx-seg" role="group" aria-label="顯示內容">
          {def.metrics.map((m) => (
            <button key={m.id} type="button" aria-pressed={m.id === s.metric} onClick={() => onMetric(m.id)}>
              {m.label}
            </button>
          ))}
        </div>
      </div>
      <div className="elx-row">
        <span className="elx-lab">年份</span>
        <div className="elx-chips" role="group" aria-label="年份" ref={chipRow}>
          {(isRef ? events.map((e) => ({ k: e.k, label: e.label })) : cycles.map((c) => ({ k: c, label: c }))).map((c) => (
            <button key={c.k} type="button" aria-pressed={c.k === s.cyc} onClick={() => onCycle(c.k)}>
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
                <button key={c.k} type="button" aria-pressed={c.k === kase} title={c.topic} onClick={() => onKase(c.k)}>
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
            <input type="checkbox" checked={s.flip} disabled={!canFlip} onChange={(e) => onFlip(e.target.checked)} /> 標出與上一屆不同黨的地方
          </label>
        )}
        <label>
          跳到{" "}
          <select value={s.sel ?? ""} onChange={(e) => onJump(e.target.value)} aria-label="選擇縣市或鄉鎮">
            {s.sel === null && <option value="">選擇…</option>}
            {units.map((u) => (
              <option key={u.k} value={u.k}>
                {u.name}
              </option>
            ))}
          </select>
        </label>
      </div>
    </section>
  );
}
