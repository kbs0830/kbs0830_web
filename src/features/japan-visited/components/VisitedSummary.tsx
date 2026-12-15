import { prefecture } from "@/shared/japan-map/prefectures";
import { COLD_MIN, HOT_MAX, LEVEL_LABEL, LEVELS, levelFill, N, pct, suggestions, type Level, type Summary, type TwPop, type TwView } from "@/features/japan-visited/lib/model";

// 踏破成績（圖說，不是表格）：大數字＋稱號、47 格狀態條、經縣值、制霸徽章；台灣人視角（每 100 晚有幾晚在去過的縣）；下一站。

export default function VisitedSummary({ s, tw, pop, visits, who }: { s: Summary; tw: TwView; pop: TwPop; visits: readonly Level[]; who: string }) {
  const nights = Math.round(tw.coverage * 100);
  const next = suggestions(visits, pop);
  return (
    <section aria-labelledby="visited-result-title">
      <h2 id="visited-result-title" className="font-serif text-xl text-(--text)">
        踏破成績 · Result
      </h2>
      <p className="mt-3 flex flex-wrap items-baseline gap-x-3 text-(--text)" data-testid="visited-rate" data-visited={s.visited}>
        <span className="font-serif text-5xl leading-none">{s.visited}</span>
        <span className="text-sm font-light text-(--muted)">/ 47 縣</span>
        <span className="font-serif text-3xl leading-none text-(--accent)">{pct(s.rate)}</span>
      </p>
      <p className="mt-3 font-serif text-lg text-(--accent)" data-testid="visited-tier">
        {s.tier.title}
        <span className="ml-2 font-sans text-sm font-light text-(--muted)">{s.tier.line}</span>
      </p>
      {s.next && <p className="mt-1 text-sm font-light text-(--muted)">再 {s.next.min - s.visited} 縣升級「{s.next.title}」</p>}

      {/* 47 格狀態條：住過→玩過→路過→沒去過，一格一縣 */}
      <div className="mt-5 flex h-3 gap-px overflow-hidden rounded-xs" aria-hidden="true">
        {LEVELS.flatMap((lv) => Array.from({ length: s.by[lv] }, (_, k) => <span key={`${lv}-${k}`} className="h-full flex-1" style={{ background: levelFill(lv) }} />))}
      </div>
      <p className="mt-2 text-sm font-light text-(--text)">
        {LEVELS.map((lv) => `${LEVEL_LABEL[lv]} ${s.by[lv]}`).join("・")}
        <span className="ml-2 text-(--muted)">（共 {N} 縣）</span>
      </p>
      <p className="mt-1 text-xs font-light text-(--muted)">
        經縣值 <b className="font-medium text-(--text)">{s.score}</b> / 141：住過 3 分、玩過 2 分、路過 1 分。
      </p>
      {s.conquered.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2" aria-label="制霸的地方">
          {s.conquered.map((c) => (
            <li key={c} className="rounded-sm border border-(--accent) px-2 py-0.5 text-sm text-(--accent)">
              {c}
            </li>
          ))}
        </ul>
      )}

      <h3 className="mt-8 font-serif text-lg text-(--text)">台灣人視角</h3>
      <p className="mt-2 text-sm font-light leading-relaxed text-(--text)" data-testid="visited-coverage">
        台灣人在日本住的每 100 晚，有 <b className="font-serif text-xl font-normal text-(--accent)">{nights}</b> 晚在{who}去過的縣。
      </p>
      <div className="mt-2 h-2.5 rounded-xs bg-(--surface)" aria-hidden="true">
        <div className="h-full rounded-xs bg-(--accent)" style={{ width: `${Math.max(nights ? 1 : 0, nights)}%` }} />
      </div>
      <p className="mt-2 text-sm font-light leading-relaxed text-(--muted)">
        台灣人最常住的前 {HOT_MAX} 縣去過 <b className="font-medium text-(--text)">{tw.hot}</b> 個；台灣人很少住的 {N - COLD_MIN + 1} 縣（第 {COLD_MIN} 名以後）去過 <b className="font-medium text-(--text)">{tw.cold}</b> 個。
        {tw.style && (
          <>
            {" "}
            路線：<b className="font-medium text-(--accent)">{tw.style.name}</b>，{tw.style.line}。
          </>
        )}
      </p>
      <p className="mt-1 text-xs font-light text-(--muted)">依觀光廳住宿統計 {pop.period} 台灣人住宿人泊計算。</p>

      {next.length > 0 && (
        <>
          <h3 className="mt-8 font-serif text-lg text-(--text)">下一站？</h3>
          <ul className="mt-2 space-y-1.5 text-sm font-light text-(--text)" aria-label="還沒去過的縣：下一站建議">
            {next.map((x) => (
              <li key={x.code}>
                <b className="font-medium">{prefecture(x.code).zh}</b>
                <span className="ml-2 text-(--muted)">{x.why}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
