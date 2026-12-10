import type { JpyRate } from "@/features/jpy/lib/jpy-rate";
import { cheapestCashBanks } from "@/features/jpy/lib/cheapest";
import type { Locale } from "@/shared/i18n/config";
import { bankEn } from "@/shared/registry/tool-en-b";
import { bankJa } from "@/shared/registry/tool-ja";

// 日幣換匯第一屏的白話結論（2026-12-03 UX 健檢包 C）：今天換現鈔最便宜的是哪家、1 萬日幣多少台幣、比近 90 天幾成的日子便宜＋小折線。
// 全部從 /api/jpy-rate 的資料用模板算出來，沒有寫死的數字。

type Bank = JpyRate["banks"][number];
type Point = { date: string; rate: number };

/** 最新市場價比近 90 天裡幾 % 的日子便宜（匯率越低＝日幣越便宜）；資料不到 10 筆回 null */
export function cheaperThanPct(trend: Point[]): number | null {
  if (trend.length < 10) return null;
  const last = trend.at(-1)!.rate;
  return Math.round((trend.filter((p) => p.rate > last).length / trend.length) * 100);
}

/** 現鈔賣出牌價最低（＝同樣台幣換最多日圓）的銀行；沒有任何現鈔牌價回 null */
export function cheapestCashBank(banks: Bank[]): { bank: Bank; rate: number } | null {
  let best: { bank: Bank; rate: number } | null = null;
  for (const b of banks) if (b.cashSell != null && (best == null || b.cashSell < best.rate)) best = { bank: b, rate: b.cashSell };
  return best;
}

const nameOf = (b: Bank, locale: Locale) => (locale === "ja" ? bankJa(b.name).name : locale === "en" ? bankEn(b.name).name : b.name.split("（")[0]);

const B = ({ children }: { children: React.ReactNode }) => <strong className="font-normal text-(--accent)">{children}</strong>;

function Spark({ points, label }: { points: Point[]; label: string }) {
  const W = 200;
  const H = 48;
  const rates = points.map((p) => p.rate);
  const min = Math.min(...rates);
  const span = Math.max(...rates) - min || 1e-4;
  const x = (i: number) => (i / (points.length - 1)) * W;
  const y = (r: number) => 4 + (1 - (r - min) / span) * (H - 8);
  const d = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.rate).toFixed(1)}`).join("");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-12 w-full max-w-60" role="img" aria-label={label}>
      <path d={d} fill="none" style={{ stroke: "var(--accent)" }} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
      <circle cx={x(points.length - 1)} cy={y(points.at(-1)!.rate)} r={3} style={{ fill: "var(--accent)" }} />
    </svg>
  );
}

export default function JpyHeadline({ banks, trend, locale = "zh-Hant" }: { banks: Bank[]; trend: Point[]; locale?: Locale }) {
  const en = locale === "en";
  const ja = locale === "ja";
  const best = cheapestCashBank(banks);
  // 同價並列（例：台灣銀行與兆豐現鈔價相同）時，引言列出全部並列的銀行，不只第一家
  const names = (cheapestCashBanks(banks)?.banks ?? []).map((b) => nameOf(b, locale));
  const nameText = names.join(ja ? "・" : en ? ", " : "、");
  const tie = names.length > 1;
  const pct = cheaperThanPct(trend);
  if (!best && pct == null) return null;
  const tenK = best ? Math.round(10000 * best.rate) : 0;
  const verdict =
    pct == null ? "" : ja ? (pct >= 70 ? "円を買うなら良いタイミング" : pct <= 30 ? "円高ぎみ、急がなければ待つのも手" : "平均的な水準") : en ? (pct >= 70 ? "a good time to buy" : pct <= 30 ? "on the expensive side, wait if you can" : "about average") : pct >= 70 ? "算是好時機" : pct <= 30 ? "偏貴，不急可以再等等" : "普普通通";
  const last = trend.at(-1);
  const sparkLabel = last ? (ja ? `過去90日の円レートの推移、最新 ${last.rate}` : en ? `Yen market rate over the last 90 days, latest ${last.rate}` : `近 90 天日圓市場價走勢，最新 ${last.rate}`) : "";
  return (
    <section aria-label={ja ? "今日のまとめ" : en ? "Today in one line" : "今天的重點"} className="mb-8 border-l-2 border-(--accent) pl-4 sm:pl-6 lg:mb-10 lg:flex lg:items-end lg:justify-between lg:gap-12">
      <p className="max-w-3xl text-lg sm:text-xl font-light text-(--text) leading-relaxed">
        {best &&
          (ja ? (
            <>
              今日、円の現金を一番安く買えるのは <B>{nameText}</B>{tie ? "（同率）" : ""}：1円 ≈ NT${best.rate.toFixed(4)}、1万円 ≈ <B>NT${tenK.toLocaleString("en-US")}</B>。
            </>
          ) : en ? (
            <>
              {tie ? "Cheapest banks for yen cash today (tied)" : "Cheapest bank for yen cash today"}: <B>{nameText}</B> — ¥1 ≈ NT${best.rate.toFixed(4)}, so ¥10,000 ≈ <B>NT${tenK.toLocaleString("en-US")}</B>.
            </>
          ) : (
            <>
              今天換日幣現鈔最便宜的是 <B>{nameText}</B>{tie ? "（同價並列）" : ""}：1 日圓 ≈ NT${best.rate.toFixed(4)}，1 萬日圓約 <B>NT${tenK.toLocaleString("en-US")}</B>。
            </>
          ))}
        {pct != null &&
          (ja ? (
            <> 市場レートは過去90日の <B>{pct}%</B> の日より円が安い水準（{verdict}）。</>
          ) : en ? (
            <> The market rate is cheaper than on <B>{pct}%</B> of the last 90 days ({verdict}).</>
          ) : (
            <> 現在市場價比近 90 天 <B>{pct}%</B> 的日子便宜（{verdict}）。</>
          ))}
      </p>
      {trend.length > 1 && (
        <div className="mt-3 lg:mt-0 lg:shrink-0">
          <Spark points={trend} label={sparkLabel} />
          <p className="text-xs text-(--muted) font-mono">{ja ? "過去90日の市場レート" : en ? "90-day market rate" : "近 90 天市場價"}</p>
        </div>
      )}
    </section>
  );
}
