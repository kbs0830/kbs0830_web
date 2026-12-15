import type { Locale } from "@/shared/i18n/config";
import { prefecture } from "@/shared/japan-map/prefectures";
import {
  delta,
  fmtCount,
  fmtPct,
  fmtPp,
  fmtShare,
  history,
  ranking,
  stat,
  stats,
  ymLabel,
  type Base,
  type Metric,
  type Nat,
  type Stays,
} from "@/features/japan-stays/lib/model";
import { prefName, staysLocale, STAYS_TEXT, withUnit } from "@/features/japan-stays/lib/text";

// 選到的縣：一句白話結論＋兩個比較（去年同月、2019 年同月）＋近兩年的小長條圖。
// 比較跨過 2026 年 1 月（統計範圍改了）時，在那一行後面註明。

const N_HIST = 25;

function Compare({ s, ym, nat, i, base, locale }: { s: Stays; ym: string; nat: Nat; i: number; base: Base; locale: Locale }) {
  const t = STAYS_TEXT[staysLocale(locale)];
  const d = delta(s, ym, nat, i, base);
  const missing = d.pp === null && d.pct === null;
  return (
    <li className="flex flex-col gap-0.5 border-t border-(--border) py-2.5">
      <span className="text-xs font-light text-(--muted)">
        {t.vsBase(t.base[base], ymLabel(d.base, locale))}
      </span>
      {missing ? (
        <span className="text-sm font-light text-(--muted)">{s.data[d.base] || !s.missing[d.base] ? t.noCompare : t.noBaseData}</span>
      ) : (
        <span className="text-sm text-(--text)">
          {t.shareDelta} <b className="font-medium">{fmtPp(d.pp, locale)}</b>
          <span className="text-(--muted)">・</span>{t.countDelta} <b className="font-medium">{fmtPct(d.pct)}</b>
          {d.basisChanged && <span className="ml-1 text-xs font-light text-(--muted)">{t.basisDiff}</span>}
        </span>
      )}
    </li>
  );
}

export default function StaysDetail({ s, ym, nat, metric, code, loaded, locale = "zh-Hant" }: { s: Stays; ym: string; nat: Nat; metric: Metric; code: string; loaded: boolean; locale?: Locale }) {
  const L = staysLocale(locale);
  const t = STAYS_TEXT[L];
  const p = prefecture(code);
  const pn = prefName(code, L);
  const i = Number(code) - 1;
  const rec = s.data[ym];
  if (!rec) return null;
  const st = stat(rec, nat, i);
  const people = t.nat[nat].people;
  const ranked = ranking(stats(rec, nat), metric, "desc", true);
  const rank = ranked.findIndex((x) => x.i === i) + 1;
  const per100 = st.share === null ? null : Math.round(st.share * 100);
  const hist = loaded ? history(s, nat, i, ym, N_HIST) : [];
  const hv = (x: (typeof hist)[number]) => (x.st ? (metric === "share" ? x.st.share : x.st.count) : null);
  const hmax = Math.max(0, ...hist.map((x) => hv(x) ?? 0));
  const lastYear = hist.length ? hist[hist.length - 13]?.ym : null;
  const cut = hist.findIndex((x) => x.ym === "2026-01");

  return (
    <article aria-labelledby="stays-detail-title" aria-live="polite">
      <h3 id="stays-detail-title" className="font-serif text-lg text-(--text)">
        {pn}
        {L !== "ja" && (
          <span className="ml-2 text-sm font-light text-(--muted)" lang="ja">
            {p.ja}
          </span>
        )}
      </h3>
      <p className="mt-1 text-xs font-light text-(--muted)">{t.detailSource(ymLabel(ym, locale))}</p>

      <div className="mt-3 flex flex-wrap items-end gap-x-6 gap-y-2">
        <p>
          <span className="block text-xs font-light text-(--muted)">{t.shareOfForeign}</span>
          <span className="font-serif text-4xl leading-none text-(--accent)">{fmtShare(st.share)}</span>
        </p>
        <p>
          <span className="block text-xs font-light text-(--muted)">{t.stayOf(people)}</span>
          <span className="font-serif text-2xl leading-none text-(--text)">{fmtCount(st.count, locale)}</span>
          <span className="ml-1 text-sm font-light text-(--muted)">{t.unit}</span>
        </p>
        {rank > 0 && (
          <p className="text-sm font-light text-(--muted)">
            {L === "ja" ? (
              <>
                {t.rankLine(metric === "share")}は <b className="font-medium text-(--text)">{rank}</b>位／{ranked.length}
              </>
            ) : (
              <>
                {t.rankLine(metric === "share")}排第 <b className="font-medium text-(--text)">{rank}</b>／{ranked.length}
              </>
            )}
          </p>
        )}
      </div>

      <p className="mt-3 text-sm font-light leading-relaxed text-(--text)">
        {per100 === null ? (
          t.noPeople(pn, people)
        ) : (
          (() => {
            const x = t.per100(pn, people, per100, st.total !== null ? fmtCount(st.total, locale) : null);
            return (
              <>
                {x.pre}
                <b className="font-medium">{x.n}</b>
                {x.post}
              </>
            );
          })()
        )}
      </p>
      {st.err && <p className="mt-1 text-xs text-(--warn)">{t.errNote}</p>}

      <ul className="mt-3">
        <Compare s={s} ym={ym} nat={nat} i={i} base="lastYear" locale={locale} />
        <Compare s={s} ym={ym} nat={nat} i={i} base="y2019" locale={locale} />
      </ul>

      {hist.length > 0 && hmax > 0 && (
        <figure className="mt-4">
          <svg viewBox={`0 0 ${N_HIST * 10} 64`} className="block h-16 w-full" role="img" aria-label={t.histAria(pn, metric === "share", people)} preserveAspectRatio="none">
            {cut > 0 && <line x1={cut * 10 - 1} x2={cut * 10 - 1} y1={0} y2={64} stroke="var(--muted)" strokeDasharray="2 2" strokeWidth={0.6} />}
            {hist.map((x, k) => {
              const v = hv(x);
              if (v === null) return null;
              const h = Math.max(1, (v / hmax) * 60);
              return (
                <rect
                  key={x.ym}
                  x={k * 10 + 1.5}
                  y={64 - h}
                  width={7}
                  height={h}
                  rx={1}
                  fill={x.ym === ym ? "var(--accent)" : x.ym === lastYear ? "color-mix(in srgb, var(--accent) 55%, var(--surface))" : "color-mix(in srgb, var(--accent) 25%, var(--surface))"}
                  opacity={x.st?.err ? 0.45 : 1}
                >
                  <title>{t.histTitle(ymLabel(x.ym, locale), metric === "share" ? fmtShare(x.st?.share ?? null) : withUnit(L, fmtCount(x.st?.count ?? null, locale)))}</title>
                </rect>
              );
            })}
          </svg>
          <figcaption className="mt-1 flex justify-between text-xs font-light text-(--muted)">
            <span>{ymLabel(hist[0].ym, locale)}</span>
            <span>{t.histCaption(metric === "share", cut > 0)}</span>
            <span>{ymLabel(ym, locale)}</span>
          </figcaption>
        </figure>
      )}
    </article>
  );
}
