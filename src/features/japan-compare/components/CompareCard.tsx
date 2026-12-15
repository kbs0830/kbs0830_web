import type { Rating } from "@/features/leave-planner/lib/planner";
import { outfitFor } from "@/features/japan-weather/lib/outfit";
import { deg, fmtRange, totalFlights, type CompareCity } from "@/features/japan-compare/lib/compare";
import { compareText, ratingText } from "@/features/japan-compare/lib/text";
import type { Locale } from "@/shared/i18n/config";
import { nf } from "@/shared/format";

// 可以下載分享的比較卡。獨立的 SVG：下載時被畫成 PNG，抓不到網頁的 CSS 變數與字型，所以顏色寫死淺色、字型用系統字（同 /tools/jpy 的速算卡）。
export const CARD_W = 540;
export const CARD_H = 720;
const MONO = "ui-monospace,'Cascadia Mono','Courier New',monospace";

export interface CardRate {
  bank: string;
  rate: number;
  /** 抓取時間（台灣時間字串） */
  stamp: string;
}

export default function CompareCard({
  cities,
  month,
  start,
  days,
  rating,
  rate,
  host,
  locale = "zh-Hant",
}: {
  cities: CompareCity[];
  month: number;
  start: string;
  days: number;
  rating: Rating;
  rate: CardRate | null;
  host: string;
  locale?: Locale;
}) {
  const t = compareText(locale);
  const c0 = t.card;
  const FONT = c0.font;
  const range = fmtRange(start, days, t.dash);
  const rowH = cities.length === 3 ? 150 : 190;
  const aria = c0.aria(cities.map((c) => c.name).join(t.listSep), range);
  const rating0 = ratingText(locale, rating);
  return (
    <svg id="jc-card" viewBox={`0 0 ${CARD_W} ${CARD_H}`} role="img" aria-label={aria} className="w-full max-w-96 rounded-sm border border-(--border)">
      <rect width={CARD_W} height={CARD_H} fill="#fafaf8" />
      <text x="36" y="52" fontFamily={MONO} fontSize="12" letterSpacing="3" fill="#6b6b6b">
        JAPAN · COMPARE
      </text>
      <text x="36" y="92" fontFamily={FONT} fontSize="28" fill="#1a1a1a">
        {c0.title}
      </text>
      <text x="36" y="118" fontFamily={MONO} fontSize="14" fill="#2d5a8e">
        {c0.sub(range, days, month)}
      </text>
      <line x1="36" x2={CARD_W - 36} y1="136" y2="136" stroke="#d9d5cd" />
      {cities.map((c, i) => {
        const m = c.months[month - 1];
        const y = 150 + i * rowH;
        const tw = totalFlights(c);
        const khh = c.flights.KHH;
        return (
          <g key={c.id} transform={`translate(0 ${y})`}>
            <text x="36" y="34" fontFamily={FONT} fontSize="26" fill="#1a1a1a">
              {c.name}
            </text>
            <text x={CARD_W - 36} y="34" textAnchor="end" fontFamily={MONO} fontSize="22" fill="#2d5a8e">
              {deg(m.low)}° ～ {deg(m.high)}°C
            </text>
            <text x="36" y="62" fontFamily={FONT} fontSize="14" fill="#1a1a1a">
              {c0.rain(deg(m.rainyDays), m.snowDays != null && m.snowDays > 0 ? deg(m.snowDays) : null, (m.outfit ?? outfitFor(m.high, m.low)).tier)}
            </text>
            <text x="36" y="86" fontFamily={FONT} fontSize="14" fill="#6b6b6b">
              {tw === 0 ? c0.noDirect : c0.direct(khh, tw)}
            </text>
            <line x1="36" x2={CARD_W - 36} y1={rowH - 14} y2={rowH - 14} stroke="#ece8e1" />
          </g>
        );
      })}
      <text x="36" y={150 + cities.length * rowH + 18} fontFamily={FONT} fontSize="14" fill="#1a1a1a">
        {c0.crowd(rating0.name, rating0.note)}
      </text>
      {rate && (
        <text x="36" y={150 + cities.length * rowH + 44} fontFamily={FONT} fontSize="14" fill="#1a1a1a">
          {c0.rate(nf.format(Math.round(rate.rate * 10000)), rate.bank, rate.stamp)}
        </text>
      )}
      <text x="36" y={CARD_H - 52} fontFamily={FONT} fontSize="11" fill="#6b6b6b">
        {c0.foot}
      </text>
      <text x="36" y={CARD_H - 30} fontFamily={MONO} fontSize="12" fill="#6b6b6b">
        {host}{locale === "zh-Hant" ? "" : locale === "en" ? "/en" : "/ja"}/tools/japan-compare
      </text>
    </svg>
  );
}

