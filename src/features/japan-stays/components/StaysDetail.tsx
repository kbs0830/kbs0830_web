import { prefecture } from "@/shared/japan-map/prefectures";
import {
  BASE_LABEL,
  delta,
  fmtCount,
  fmtPct,
  fmtPp,
  fmtShare,
  history,
  NAT_LABEL,
  ranking,
  stat,
  stats,
  ymLabel,
  type Base,
  type Metric,
  type Nat,
  type Stays,
} from "@/features/japan-stays/lib/model";

// 選到的縣：一句白話結論＋兩個比較（去年同月、2019 年同月）＋近兩年的小長條圖。
// 比較跨過 2026 年 1 月（統計範圍改了）時，在那一行後面註明。

const N_HIST = 25;

function Compare({ s, ym, nat, i, base }: { s: Stays; ym: string; nat: Nat; i: number; base: Base }) {
  const d = delta(s, ym, nat, i, base);
  const missing = d.pp === null && d.pct === null;
  return (
    <li className="flex flex-col gap-0.5 border-t border-(--border) py-2.5">
      <span className="text-xs font-light text-(--muted)">
        比{BASE_LABEL[base]}（{ymLabel(d.base)}）
      </span>
      {missing ? (
        <span className="text-sm font-light text-(--muted)">{s.data[d.base] || !s.missing[d.base] ? "這個月沒有可比較的數字" : "那個月沒有資料"}</span>
      ) : (
        <span className="text-sm text-(--text)">
          占比 <b className="font-medium">{fmtPp(d.pp)}</b>
          <span className="text-(--muted)">・</span>人泊 <b className="font-medium">{fmtPct(d.pct)}</b>
          {d.basisChanged && <span className="ml-1 text-xs font-light text-(--muted)">（統計範圍不同，僅供參考）</span>}
        </span>
      )}
    </li>
  );
}

export default function StaysDetail({ s, ym, nat, metric, code, loaded }: { s: Stays; ym: string; nat: Nat; metric: Metric; code: string; loaded: boolean }) {
  const p = prefecture(code);
  const i = Number(code) - 1;
  const rec = s.data[ym];
  if (!rec) return null;
  const st = stat(rec, nat, i);
  const people = NAT_LABEL[nat].people;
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
        {p.zh}
        <span className="ml-2 text-sm font-light text-(--muted)" lang="ja">
          {p.ja}
        </span>
      </h3>
      <p className="mt-1 text-xs font-light text-(--muted)">{ymLabel(ym)}・觀光廳第 2 次速報</p>

      <div className="mt-3 flex flex-wrap items-end gap-x-6 gap-y-2">
        <p>
          <span className="block text-xs font-light text-(--muted)">占外國旅客</span>
          <span className="font-serif text-4xl leading-none text-(--accent)">{fmtShare(st.share)}</span>
        </p>
        <p>
          <span className="block text-xs font-light text-(--muted)">{people}住宿</span>
          <span className="font-serif text-2xl leading-none text-(--text)">{fmtCount(st.count)}</span>
          <span className="ml-1 text-sm font-light text-(--muted)">人泊</span>
        </p>
        {rank > 0 && (
          <p className="text-sm font-light text-(--muted)">
            {metric === "share" ? "比例" : "人數"}排第 <b className="font-medium text-(--text)">{rank}</b>／{ranked.length}
          </p>
        )}
      </div>

      <p className="mt-3 text-sm font-light leading-relaxed text-(--text)">
        {per100 === null ? (
          `這個月${p.zh}沒有${people}的數字。`
        ) : (
          <>
            在{p.zh}住宿的外國旅客，每 100 人泊有 <b className="font-medium">{per100}</b> 人泊是{people}
            {st.total !== null && `（外國旅客共 ${fmtCount(st.total)} 人泊）`}。
          </>
        )}
      </p>
      {st.err && <p className="mt-1 text-xs text-(--warn)">誤差大：觀光廳標註這個估計值的標準誤差率 30% 以上（±30% 以上），看大概就好。</p>}

      <ul className="mt-3">
        <Compare s={s} ym={ym} nat={nat} i={i} base="lastYear" />
        <Compare s={s} ym={ym} nat={nat} i={i} base="y2019" />
      </ul>

      {hist.length > 0 && hmax > 0 && (
        <figure className="mt-4">
          <svg viewBox={`0 0 ${N_HIST * 10} 64`} className="block h-16 w-full" role="img" aria-label={`${p.zh}近兩年每月${metric === "share" ? `${people}占外國旅客的比例` : `${people}人泊`}長條圖`} preserveAspectRatio="none">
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
                  <title>{`${ymLabel(x.ym)}：${metric === "share" ? fmtShare(x.st?.share ?? null) : `${fmtCount(x.st?.count ?? null)} 人泊`}`}</title>
                </rect>
              );
            })}
          </svg>
          <figcaption className="mt-1 flex justify-between text-xs font-light text-(--muted)">
            <span>{ymLabel(hist[0].ym)}</span>
            <span>近兩年每月{metric === "share" ? "比例" : "人泊"}；深色＝這個月、中間色＝去年同月{cut > 0 ? "、虛線＝統計範圍改變" : ""}</span>
            <span>{ymLabel(ym)}</span>
          </figcaption>
        </figure>
      )}
    </article>
  );
}
