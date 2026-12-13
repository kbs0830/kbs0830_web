"use client";

import { useEffect, useRef, useState } from "react";
import { scrollBehavior } from "@/shared/client/motion";
import AnswerBar from "@/shared/tool-kit/AnswerBar";
import { revealAnswer } from "@/shared/tool-kit/answer-in-view";
import { dayOf, headline, verdictOf } from "@/features/koyo/lib/status";
import { sakuraNormal } from "@/features/koyo/lib/today";
import type { MD, Station } from "@/features/koyo/lib/data";
import { REGION_ORDER } from "@/features/sakura/lib/sakura";

// /tools/sakura 補強（2026-12-09，總機：櫻花部分不另做重複的工具，只補缺的）：選城市＋你預計去的日期 → 「滿開後幾天、約幾分開」。
// 平年日同一份氣象廳資料（features/koyo/data/data.json，跟列表的 features/sakura/lib/sakura.ts 由 data.test.ts 對照），判斷在 features/koyo/lib/status.ts。
// stations 由 server 端挑好（列表那 13 城）傳進來，不要在 client import data.ts（整份 58 站會跟進 bundle）。不存輸入、不寫網址。
const YEAR = 2027;
const field = "min-h-11 w-full min-w-0 bg-transparent border border-(--field-border) rounded-sm px-3 py-2 text-base text-(--text) focus:outline-hidden focus:border-(--accent)";
const lbl = "flex min-w-0 flex-col gap-2 text-[11px] text-(--muted) font-mono tracking-wide";
const chipBase = "min-h-11 px-3 rounded-sm border text-sm font-light transition-colors";
const PRESETS: { label: string; md: MD }[] = [
  { label: "3 月下旬", md: [3, 25] },
  { label: "4 月上旬", md: [4, 5] },
  { label: "4 月中旬", md: [4, 15] },
  { label: "4 月下旬", md: [4, 25] },
  { label: "5 月上旬", md: [5, 5] },
];
const pad = (n: number) => String(n).padStart(2, "0");

function parseMD(v: string): MD | null {
  const m = v.match(/^(\d{2})-(\d{2})$/);
  if (!m) return null;
  const mo = Number(m[1]);
  const d = Number(m[2]);
  const t = new Date(Date.UTC(YEAR, mo - 1, d));
  return t.getUTCMonth() === mo - 1 && t.getUTCDate() === d ? [mo, d] : null;
}

/** 下拉分組（2026-12-12，訪客實測：順序既不是地理也不是開花先後）：依氣象廳地區（南 → 北，同 REGIONS），同地區內照開花先後；那霸標品種，跟下面列表同名 */
function groupByRegion(stations: Station[]) {
  const groups = new Map<string, Station[]>();
  for (const s of stations) groups.set(s.regionZh, [...(groups.get(s.regionZh) ?? []), s]);
  return [...groups].toSorted((a, b) => REGION_ORDER.indexOf(a[0]) - REGION_ORDER.indexOf(b[0]));
}
const optionName = (s: Station) => (s.sakura?.species.includes("ひかん") ? `${s.zh}（寒緋櫻）` : s.zh);

export default function SakuraDateCheck({ stations }: { stations: Station[] }) {
  const [id, setIdRaw] = useState(stations.find((s) => s.id === "tokyo")?.id ?? stations[0]!.id);
  const [date, setDateRaw] = useState<MD | null>(null);
  // 動過城市或日期＝底部摘要列可以浮了；點日期（含快速日期）後判定不在畫面內就捲過去，同紅葉頁（麻糬 B-05）
  const [touched, setTouched] = useState(false);
  const [reveal, setReveal] = useState(0);
  const resultRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (reveal) revealAnswer(resultRef.current, scrollBehavior());
  }, [reveal]);
  const setId = (v: string) => {
    setIdRaw(v);
    setTouched(true);
  };
  const setDate = (d: MD | null) => {
    setDateRaw(d);
    setTouched(true);
    setReveal((n) => n + 1);
  };
  const station = stations.find((s) => s.id === id)!;
  const verdict = date ? verdictOf(station, dayOf(date), ["sakura"]) : null;
  const summary = verdict ? headline(station, verdict) : sakuraNormal(station);
  const same = (m: MD) => !!date && date[0] === m[0] && date[1] === m[1];

  return (
    <section id="sakura-date" className="mb-10 space-y-4 rounded-sm border border-(--border) p-4" aria-labelledby="sakura-date-h" data-testid="sakura-date">
      <h2 id="sakura-date-h" className="text-sm font-normal text-(--text)">
        你預計哪天去？看那天大約幾分開
      </h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={lbl}>
          城市
          <select value={id} onChange={(e) => setId(e.target.value)} className={field} data-testid="sd-city">
            {groupByRegion(stations).map(([region, list]) => (
              <optgroup key={region} label={region}>
                {list.map((s) => (
                  <option key={s.id} value={s.id}>
                    {optionName(s)}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label className={lbl}>
          預計出發日（年份不影響，平年值只看月／日）
          <input
            type="date"
            min={`${YEAR}-01-01`}
            max={`${YEAR}-12-31`}
            value={date ? `${YEAR}-${pad(date[0])}-${pad(date[1])}` : ""}
            onChange={(e) => setDate(parseMD(e.target.value.slice(5)))}
            className={field}
            data-testid="sd-date"
          />
        </label>
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="快速選日期">
        {PRESETS.map((x) => (
          <button key={x.label} type="button" aria-pressed={same(x.md)} onClick={() => setDate(x.md)} className={`${chipBase} ${same(x.md) ? "border-(--accent) bg-(--accent-light) text-(--text)" : "border-(--border) text-(--muted) hover:border-(--accent)"}`}>
            {x.label}
            <span className="font-mono text-xs tabular-nums">（{x.md[0]}/{x.md[1]}）</span>
          </button>
        ))}
      </div>
      <p ref={resultRef} id="sd-result" className="scroll-mt-24 scroll-mb-6 text-sm font-light text-(--text) leading-relaxed text-pretty" aria-live="polite" data-testid="sd-result">
        {summary}
      </p>
      <p className="text-xs font-light text-(--muted) leading-relaxed text-pretty">
        用的是下面表格的平年日，不是今年的預測。「約幾分開」是把開花日當 1 分、滿開日當 8 分直線粗估，標「估計」的都不是官方說法；滿開後約一週開始落花。快速日期按鈕括號裡是實際代入的月／日。秋天的楓葉、銀杏同樣可以選日期看，見<a href="/tools/koyo" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">日本紅葉・楓葉時間表</a>。
      </p>
      {/* 手機上城市選單、日期在判定上方，換城市時判定可能在畫面外：底部浮一行 */}
      <AnswerBar
        name="sd"
        targetId="sd-result"
        watchId="sakura-date"
        armed={touched}
        tone="text"
        valueClass="text-(--text)"
        label={date ? `${optionName(station)} · ${date[0]}/${date[1]}（平年日）` : `${optionName(station)}（平年日）`}
        value={summary.replace(/^你去的時候：/, "").replace(/。選一個日期.*$/, "")}
        spoken={summary}
        go="看判定"
      />
    </section>
  );
}
