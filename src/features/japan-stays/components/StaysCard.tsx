import { SITE_URL } from "@/shared/site/site";
import type { Locale } from "@/shared/i18n/config";
import CardDownload from "@/shared/tool-kit/CardDownload";
import { fmtCount, fmtShare, topByCount, ymLabel, type MonthRec, type Nat } from "@/features/japan-stays/lib/model";
import { prefNameAt, staysLocale, STAYS_TEXT, withUnit } from "@/features/japan-stays/lib/text";

// 分享圖卡：目前選的月份與國籍，人泊最多的 5 個縣（長條）＋各自占外國旅客的比例。下載成 PNG（CardDownload）。
// 圖卡是獨立的 SVG（下載時抓不到網頁的 CSS 變數跟字型），顏色寫死淺色、字型用系統字（照 jpy 的 YenCard）。

const W = 540;
const H = 675;
const SERIF = "'Noto Serif JP','Noto Serif TC','PMingLiU',serif";
const ACCENT = "#2d5a8e";
const host = SITE_URL.replace(/^https?:\/\//, "");

export default function StaysCard({ rec, ym, nat, locale = "zh-Hant" }: { rec: MonthRec; ym: string; nat: Nat; locale?: Locale }) {
  const L = staysLocale(locale);
  const t = STAYS_TEXT[L];
  const FONT = t.cardFont;
  const top = topByCount(rec, nat, 5);
  const people = t.nat[nat].people;
  const ymL = ymLabel(ym, locale);
  const max = Math.max(1, ...top.map((x) => x.count ?? 0));
  const jp = rec.jp?.[nat] ?? null;
  const jpShare = jp !== null && rec.jp?.t ? jp / rec.jp.t : null;
  const id = "japan-stays-card";
  return (
    <details className="mt-10 group">
      <summary className="min-h-11 cursor-pointer text-sm font-light text-(--text) hover:text-(--accent) flex items-center">{t.cardSummary(ymL, people)}</summary>
      <div className="mt-3 flex flex-col items-start gap-3">
        <svg id={id} xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${W} ${H}`} className="h-auto w-full max-w-[360px] rounded-sm border border-(--border)" role="img" aria-label={t.cardAria(ymL, people)}>
          <rect width={W} height={H} fill="#fafaf8" />
          <text x={40} y={66} fontFamily={FONT} fontSize={20} fill="#6b6b6b">
            {t.cardKicker(ymL)}
          </text>
          <text x={40} y={112} fontFamily={SERIF} fontSize={34} fill="#1a1a1a">
            {t.cardTitle(people)}
          </text>
          {jp !== null && (
            <text x={40} y={150} fontFamily={FONT} fontSize={18} fill="#6b6b6b">
              {t.cardJp(fmtCount(jp, locale), fmtShare(jpShare))}
            </text>
          )}
          {top.map((x, k) => {
            const y = 200 + k * 84;
            const w = ((x.count ?? 0) / max) * 300;
            return (
              <g key={x.i}>
                <text x={40} y={y + 22} fontFamily={FONT} fontSize={22} fill="#1a1a1a">
                  {k + 1}. {prefNameAt(x.i, L)}
                </text>
                <rect x={40} y={y + 36} width={300} height={14} rx={2} fill="#f0ede8" />
                <rect x={40} y={y + 36} width={Math.max(2, w)} height={14} rx={2} fill={ACCENT} />
                <text x={354} y={y + 49} fontFamily={FONT} fontSize={18} fill="#1a1a1a">
                  {withUnit(L, fmtCount(x.count, locale))}
                </text>
                <text x={W - 40} y={y + 22} fontFamily={FONT} fontSize={16} fill="#6b6b6b" textAnchor="end">
                  {t.cardRowShare(fmtShare(x.share))}
                </text>
              </g>
            );
          })}
          <text x={40} y={H - 54} fontFamily={FONT} fontSize={14} fill="#6b6b6b">
            {t.cardSource(rec.b === "room20" ? t.cardBasisRoom20 : t.cardBasisEmp10)}
          </text>
          <text x={40} y={H - 30} fontFamily={FONT} fontSize={14} fill={ACCENT}>
            {host}{L === "ja" ? "/ja" : ""}/tools/japan-stays
          </text>
        </svg>
        <CardDownload svgId={id} file={`japan-stays-${nat}-${ym}`} width={W * 2} height={H * 2} />
      </div>
    </details>
  );
}
