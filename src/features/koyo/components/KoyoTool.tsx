"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { Route } from "next";
import { useSearchParams } from "next/navigation";
import Timeline from "@/features/koyo/components/Timeline";
import { AUTUMN_STATIONS, FORECAST_LINKS, POPULAR, REGIONS, stationById, weatherHref, type MD, type Station } from "@/features/koyo/lib/data";
import { citiesAtBest } from "@/features/koyo/lib/best";
import { AUTUMN, dayOf, headline, KIND_LABEL, verdictOf } from "@/features/koyo/lib/status";
import { autumnNormal, koyoToday } from "@/features/koyo/lib/today";
import { useTodayMd } from "@/shared/client/use-today";
import { scrollBehavior } from "@/shared/client/motion";
import AnswerBar from "@/shared/tool-kit/AnswerBar";
import { revealAnswer } from "@/shared/tool-kit/answer-in-view";

// 紅葉・黃葉平年日（/tools/koyo）：選城市 → 選你預計去的日期 → 白話結論＋時間軸圖＋「這天哪些城市剛好」。
// 全部在瀏覽器算、不存輸入；城市與日期寫進網址（?c=tokyo&d=04-02），可以分享。資料與算法在 features/koyo/lib/。
// 年份固定用 2027（只拿月與日比，平年日沒有年份）；<input type="date"> 限制在 2027 年內。
const YEAR = 2027;
const DEFAULT_CITY = "tokyo";

const field = "min-h-11 w-full min-w-0 bg-transparent border border-(--field-border) rounded-sm px-3 py-2 text-base text-(--text) focus:outline-hidden focus:border-(--accent)";
const lbl = "flex min-w-0 flex-col gap-2 text-[11px] text-(--muted) font-mono tracking-wide";
const chipBase = "min-h-11 px-3 rounded-sm border text-sm font-light transition-colors";
const chipOn = "border-(--accent) bg-(--accent-light) text-(--text)";
const chipOff = "border-(--border) text-(--muted) hover:border-(--accent)";
const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

const pad = (n: number) => String(n).padStart(2, "0");
const toParam = ([m, d]: MD) => `${pad(m)}-${pad(d)}`;
const toInput = (v: MD) => `${YEAR}-${toParam(v)}`;

/** "04-02" → [4, 2]；不合法（2/30、亂打）回 null */
function parseMD(v: string | null): MD | null {
  const m = v?.match(/^(\d{1,2})-(\d{1,2})$/);
  if (!m) return null;
  const mo = Number(m[1]);
  const d = Number(m[2]);
  const t = new Date(Date.UTC(YEAR, mo - 1, d));
  return t.getUTCMonth() === mo - 1 && t.getUTCDate() === d ? [mo, d] : null;
}

const SHOW_BEST = 8;

function BestChip({ s, on, onPick }: { s: Station; on: boolean; onPick: (id: string) => void }) {
  return (
    <li>
      <button type="button" onClick={() => onPick(s.id)} className={`${chipBase} ${on ? chipOn : chipOff}`} aria-label={`看${s.zh}`}>
        {s.zh}
      </button>
    </li>
  );
}

const PRESETS: { label: string; md: MD }[] = [
  { label: "10 月下旬", md: [10, 25] },
  { label: "11 月上旬", md: [11, 5] },
  { label: "11 月中旬", md: [11, 15] },
  { label: "11 月下旬", md: [11, 25] },
  { label: "12 月上旬", md: [12, 5] },
  { label: "12 月中旬", md: [12, 15] },
];

export default function KoyoTool() {
  const p = useSearchParams();
  const [cityId, setCityId] = useState(() => stationById(p.get("c"))?.id ?? DEFAULT_CITY);
  const [date, setDate] = useState<MD | null>(() => parseMD(p.get("d")));
  const station = stationById(cityId)!;

  const sync = (c: string, d: MD | null) => {
    const q = new URLSearchParams();
    if (c !== DEFAULT_CITY) q.set("c", c);
    if (d) q.set("d", toParam(d));
    const s = q.toString();
    history.replaceState(null, "", s ? `?${s}` : location.pathname);
  };
  // 動過城市或日期＝底部摘要列可以浮了（還沒動時第一屏的「今天」那段就是答案）
  const [touched, setTouched] = useState(false);
  const pickCity = (id: string) => {
    setCityId(id);
    setTouched(true);
    sync(id, date);
  };
  const pickDate = (d: MD | null) => {
    setDate(d);
    setTouched(true);
    sync(cityId, d);
  };

  const day = date ? dayOf(date) : null;
  const verdict = day !== null ? verdictOf(station, day, AUTUMN) : null;
  const here = day !== null ? citiesAtBest(day, AUTUMN) : [];
  const wHref = weatherHref(station);
  const popular = POPULAR.map((id) => stationById(id)!);
  // 結論先行（2026-12-10）：第一屏先說「今天這個城市的楓葉、銀杏」，跟著下面選的城市換；日期在瀏覽器才知道，hydration 前先預留高度
  const todayMd = useTodayMd();
  // 點了快速日期／選了日期後，判定在折疊下方、畫面不會跟著動，訪客以為沒反應（2026-12-10，Meta AI 第二版實測）：
  // 判定不在視野內就捲過去（只捲到剛好看得到，不置中）；尊重 prefers-reduced-motion
  const resultRef = useRef<HTMLDivElement>(null);
  const [reveal, setReveal] = useState(0);
  useEffect(() => {
    if (reveal) revealAnswer(resultRef.current, scrollBehavior());
  }, [reveal]);
  const now = todayMd ? koyoToday(station, todayMd) : null;
  const normal = autumnNormal(station)[0];
  const summary = verdict && date ? headline(station, verdict).replace(/^你去的時候：/, "") : normal ? `${normal.label}：${normal.text}` : `${station.zh}沒有紅葉平年日資料`;

  return (
    <div className="space-y-10">
      <div className="mt-4 min-h-28 sm:min-h-24" aria-live="polite" data-testid="koyo-today">
        {now && (
          <div className="border-l-2 border-(--accent) pl-4">
            <p className="text-base font-normal leading-relaxed text-(--text) text-pretty">{now.lead}</p>
            {now.rest.map((r) => (
              <p key={r.label} className="mt-1 text-sm font-light leading-relaxed text-(--muted) text-pretty">
                {r.label}：{r.text}
              </p>
            ))}
            <p className="mt-1 text-xs font-light text-(--muted)">平年日（過去 30 年平均），不是今年的預測。</p>
          </div>
        )}
      </div>
      <div id="sk-inputs" className="space-y-10">
      <section aria-labelledby="sk-city-h" className="space-y-3">
        <h2 id="sk-city-h" className="text-base font-normal text-(--text) tracking-wide">
          1. 你要去哪個城市
        </h2>
        <div className="flex flex-wrap gap-2" role="group" aria-label="常去的城市" data-testid="sk-popular">
          {popular.map((s) => (
            <button key={s.id} type="button" aria-pressed={cityId === s.id} onClick={() => pickCity(s.id)} className={`${chipBase} ${cityId === s.id ? chipOn : chipOff}`}>
              {s.zh}
            </button>
          ))}
        </div>
        <label className={lbl}>
          其他地點（氣象廳 {AUTUMN_STATIONS.length} 個有紅葉觀測的站）
          <select value={cityId} onChange={(e) => pickCity(e.target.value)} className={field} data-testid="sk-select">
            {REGIONS.map((r) => (
              <optgroup key={r.ja} label={r.zh}>
                {AUTUMN_STATIONS.filter((s) => s.region === r.ja).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.zh}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
      </section>

      <section aria-labelledby="sk-date-h" className="space-y-3">
        <h2 id="sk-date-h" className="text-base font-normal text-(--text) tracking-wide">
          2. 你預計哪天去
        </h2>
        <label className={lbl}>
          預計出發日（只看月和日，年份不影響）
          <input
            type="date"
            min={`${YEAR}-01-01`}
            max={`${YEAR}-12-31`}
            value={date ? toInput(date) : ""}
            onChange={(e) => {
              pickDate(parseMD(e.target.value.slice(5)));
              setReveal((n) => n + 1);
            }}
            className={`${field} sm:max-w-56`}
            data-testid="sk-date"
          />
        </label>
        <div className="flex flex-wrap gap-2" role="group" aria-label="快速選日期">
          {PRESETS.map((x) => (
            <button key={x.label} type="button" aria-pressed={!!date && date[0] === x.md[0] && date[1] === x.md[1]} onClick={() => {
              pickDate(x.md);
              setReveal((n) => n + 1);
            }} className={`${chipBase} ${date && date[0] === x.md[0] && date[1] === x.md[1] ? chipOn : chipOff}`}>
              {x.label}
            </button>
          ))}
        </div>
      </section>
      </div>

      <section aria-labelledby="sk-result-h" className="space-y-4">
        <h2 id="sk-result-h" className="text-base font-normal text-(--text) tracking-wide">
          {station.zh}的楓葉、銀杏平年日
        </h2>
        <div ref={resultRef} id="sk-result" className="scroll-mt-24 scroll-mb-6 rounded-sm border border-(--border) bg-(--surface) p-4 space-y-3" aria-live="polite" data-testid="sk-result">
          {verdict && date ? (
            <>
              <p className="text-lg font-light text-(--text) text-pretty" data-testid="sk-headline">
                {headline(station, verdict)}
              </p>
              <p className="text-xs text-(--muted) font-light tabular-nums">
                你選的日期：{date[0]}/{date[1]}
              </p>
              {verdict.items.length === 0 && verdict.next && (
                <p className="text-sm font-light text-(--muted) text-pretty">
                  平年的 {verdict.next.at[0]}/{verdict.next.at[1]} 前後開始。想賞楓，選秋天（10～12 月）的日期再看一次。
                </p>
              )}
            </>
          ) : (
            <>
              <p className="text-lg font-light text-(--text) text-pretty" data-testid="sk-headline">
                還沒選日期，先看{station.zh}的平年日：
              </p>
              <ul className="divide-y divide-(--border) border-t border-(--border)" data-testid="sk-normal">
                {autumnNormal(station).map((r) => (
                  <li key={r.label} className="flex flex-col gap-1 py-2.5 sm:flex-row sm:gap-3">
                    <span className="shrink-0 text-[13px] font-mono text-(--muted) sm:w-24">{r.label}</span>
                    <span className="text-sm font-light text-(--text) leading-relaxed text-pretty">{r.text}</span>
                  </li>
                ))}
              </ul>
              <p className="text-sm font-light text-(--muted) text-pretty">選一個日期，看那天是「還沒變色」「剛好」還是「快掉光」。</p>
            </>
          )}
          <p className="border-t border-(--border) pt-3 text-xs font-light text-(--muted) leading-relaxed text-pretty">
            這是氣象廳的平年日（1991～2020 年平均），<strong className="font-normal text-(--text)">不是今年的預測</strong>。實際每年會前後差一週以上；「最好看的幾天」是本站用平年日粗估，不是官方說法。
          </p>
        </div>

        <Timeline station={station} day={day} />

        {station.kaede?.alt && (
          <p className="text-xs font-light text-(--muted) leading-relaxed text-pretty">
            {station.zh}沒有一般的いろはかえで，氣象廳改觀測「{station.kaede.alt}」，紅葉日以那個品種為準。
          </p>
        )}
        <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm font-light text-(--text) leading-relaxed">
          {wHref && (
            <Link href={wHref} className={`${link} inline-block py-1.5`}>
              {station.zh}的天氣與穿搭
            </Link>
          )}
          {date && (
            <Link href={`/tools/japan-month/${date[0]}` as Route} className={`${link} inline-block py-1.5`}>
              日本 {date[0]} 月去哪、穿什麼
            </Link>
          )}
        </p>
      </section>

      {here.length > 0 && date && (
        <section aria-labelledby="sk-here-h" className="space-y-3" data-testid="sk-here">
          <h2 id="sk-here-h" className="text-base font-normal text-(--text) tracking-wide">
            {date[0]}/{date[1]}，這些地方剛好在最好看的時候
          </h2>
          <div className="space-y-3">
            {here.map((g) => (
              <div key={g.kind}>
                <p className="text-[11px] text-(--muted) font-mono tracking-wide">
                  {KIND_LABEL[g.kind]}（{g.stations.length} 站）
                </p>
                <ul className="mt-1.5 flex flex-wrap gap-2">
                  {g.stations.slice(0, SHOW_BEST).map((s: Station) => (
                    <BestChip key={s.id} s={s} on={cityId === s.id} onPick={pickCity} />
                  ))}
                </ul>
                {g.stations.length > SHOW_BEST && (
                  <details className="group/more mt-2">
                    <summary className="flex min-h-11 cursor-pointer list-none items-center text-sm font-light text-(--accent) [&::-webkit-details-marker]:hidden">
                      <span className="group-open/more:hidden">還有 {g.stations.length - SHOW_BEST} 站</span>
                      <span className="hidden group-open/more:inline">收起</span>
                    </summary>
                    <ul className="flex flex-wrap gap-2">
                      {g.stations.slice(SHOW_BEST).map((s: Station) => (
                        <BestChip key={s.id} s={s} on={cityId === s.id} onPick={pickCity} />
                      ))}
                    </ul>
                  </details>
                )}
              </div>
            ))}
          </div>
          <p className="text-xs font-light text-(--muted) leading-relaxed text-pretty">按城市名會切換到那個城市。「最好看」是本站用平年日粗估（葉子＝紅（黃）葉日起、到落葉日前的前 4 成時間）。</p>
        </section>
      )}

      <section aria-labelledby="sk-fc-h" className="space-y-2">
        <h2 id="sk-fc-h" className="text-base font-normal text-(--text) tracking-wide">
          想知道今年實際會幾號？
        </h2>
        <p className="text-sm font-light text-(--muted) leading-relaxed text-pretty">
          氣象廳只公布觀測結果與平年日，不發布紅葉預測。今年的預測請看這些（本站不抄他們的數字，日期以官網為準）：
        </p>
        <ul className="flex flex-wrap gap-x-5 gap-y-1">
          {FORECAST_LINKS.filter((l) => l.kind === "koyo").map((l) => (
            <li key={l.url}>
              <a href={l.url} target="_blank" rel="noopener noreferrer" className={`${link} inline-block py-2 text-sm font-light`}>
                {l.zh}
              </a>
            </li>
          ))}
        </ul>
      </section>
      {/* 換城市時判定在下面、畫面不動（點日期會自己捲過去）：輸入區在畫面內、判定不在時底部浮一行 */}
      <AnswerBar
        name="sk"
        targetId="sk-result"
        watchId="sk-inputs"
        armed={touched}
        tone="text"
        valueClass="text-(--text)"
        label={date ? `${station.zh} · ${date[0]}/${date[1]}（平年日）` : `${station.zh}（平年日）`}
        value={summary}
        spoken={summary}
        go="看判定"
      />
    </div>
  );
}

