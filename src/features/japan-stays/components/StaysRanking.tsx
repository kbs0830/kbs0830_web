import { useState } from "react";
import type { Locale } from "@/shared/i18n/config";
import { codeAt } from "@/shared/japan-map/prefectures";
import SortControl from "@/shared/ui/SortControl";
import { fmtCount, fmtShare, ranking, type Metric, type Stat } from "@/features/japan-stays/lib/model";
import { prefName, staysLocale, STAYS_TEXT } from "@/features/japan-stays/lib/text";

// 排行：一列一個縣（名稱＋長條＋數字），可以點（點了選那個縣、上面的明細跟著換）。
// 預設不列誤差大的縣（觀光廳標「*」，標準誤差率 30% 以上），開關打開才列、列出來的標「誤差大」。先列 10 個，按鈕展開全部。

const FIRST = 10;

export default function StaysRanking({ list, metric, people, sel, onPick, locale = "zh-Hant" }: { list: Stat[]; metric: Metric; people: string; sel: string; onPick: (code: string) => void; locale?: Locale }) {
  const L = staysLocale(locale);
  const t = STAYS_TEXT[L];
  const [dir, setDir] = useState<"desc" | "asc">("desc");
  const [withErr, setWithErr] = useState(false);
  const [all, setAll] = useState(false);
  const rows = ranking(list, metric, dir, withErr);
  const nErr = list.filter((x) => x.err).length;
  const v = (x: Stat) => (metric === "share" ? x.share : x.count) ?? 0;
  const max = Math.max(...rows.map(v), 0) || 1;
  const shown = all ? rows : rows.slice(0, FIRST);
  const title = dir === "desc" ? t.rankTitleDesc(people) : t.rankTitleAsc(people);

  return (
    <section aria-labelledby="stays-rank-title">
      <h3 id="stays-rank-title" className="font-serif text-lg text-(--text)">
        {title}
        <span className="ml-2 text-sm font-light text-(--muted)">{t.rankBy(metric === "share")}</span>
      </h3>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <SortControl options={[{ key: metric, label: metric === "share" ? t.sortShare : t.sortCount }]} value={{ key: metric, dir }} onChange={(n) => setDir(n.dir)} locale={locale} />
        {nErr > 0 && (
          <label className="flex min-h-11 items-center gap-2 text-sm font-light text-(--text)">
            <input type="checkbox" checked={withErr} onChange={(e) => setWithErr(e.target.checked)} className="h-4 w-4 accent-(--accent)" />
            {t.withErr(nErr)}
          </label>
        )}
      </div>
      <ol className="mt-3 divide-y divide-(--border) border-y border-(--border)">
        {shown.map((x) => {
          const code = codeAt(x.i);
          const rank = rows.indexOf(x) + 1;
          return (
            <li key={code}>
              <button
                type="button"
                onClick={() => onPick(code)}
                aria-pressed={code === sel}
                className={`grid min-h-11 w-full grid-cols-[2rem_5.5rem_1fr_4.5rem] items-center gap-2 py-1.5 text-left text-sm font-light transition-colors hover:bg-(--surface) ${code === sel ? "bg-(--accent-light)" : ""}`}
              >
                <span className="font-mono text-xs text-(--muted)">{rank}</span>
                <span className="text-(--text)">
                  {prefName(code, L)}
                  {x.err && <span className="ml-1 text-[0.65rem] text-(--muted)">{t.errTag}</span>}
                </span>
                <span className="h-2 rounded-xs bg-(--surface)">
                  <span className="block h-full rounded-xs bg-(--accent)" style={{ width: `${Math.max(1, (v(x) / max) * 100)}%`, opacity: x.err ? 0.45 : 1 }} />
                </span>
                <span className="text-right font-mono text-xs text-(--text)">{metric === "share" ? fmtShare(x.share) : fmtCount(x.count, locale)}</span>
              </button>
            </li>
          );
        })}
      </ol>
      {rows.length > FIRST && (
        <button type="button" onClick={() => setAll(!all)} aria-expanded={all} className="mt-3 min-h-11 rounded-sm border border-(--field-border) px-3 text-sm font-light text-(--text) hover:border-(--accent)">
          {all ? t.collapse(FIRST) : t.showAll(rows.length)}
        </button>
      )}
    </section>
  );
}
