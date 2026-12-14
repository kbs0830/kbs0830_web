import { SITE_URL } from "@/shared/site/site";
import { codeAt, prefecture } from "@/shared/japan-map/prefectures";
import CardDownload from "@/shared/tool-kit/CardDownload";
import { fmtCount, fmtShare, NAT_LABEL, topByCount, ymLabel, type MonthRec, type Nat } from "@/features/japan-stays/lib/model";

// 分享圖卡：目前選的月份與國籍，人泊最多的 5 個縣（長條）＋各自占外國旅客的比例。下載成 PNG（CardDownload）。
// 圖卡是獨立的 SVG（下載時抓不到網頁的 CSS 變數跟字型），顏色寫死淺色、字型用系統字（照 jpy 的 YenCard）。

const W = 540;
const H = 675;
const FONT = "'Noto Sans TC','Microsoft JhengHei','PingFang TC',sans-serif";
const SERIF = "'Noto Serif JP','Noto Serif TC','PMingLiU',serif";
const ACCENT = "#2d5a8e";
const host = SITE_URL.replace(/^https?:\/\//, "");

export default function StaysCard({ rec, ym, nat }: { rec: MonthRec; ym: string; nat: Nat }) {
  const top = topByCount(rec, nat, 5);
  const people = NAT_LABEL[nat].people;
  const max = Math.max(1, ...top.map((x) => x.count ?? 0));
  const jp = rec.jp?.[nat] ?? null;
  const jpShare = jp !== null && rec.jp?.t ? jp / rec.jp.t : null;
  const id = "japan-stays-card";
  return (
    <details className="mt-10 group">
      <summary className="min-h-11 cursor-pointer text-sm font-light text-(--text) hover:text-(--accent) flex items-center">分享圖卡：{ymLabel(ym)}{people}住最多的 5 個縣</summary>
      <div className="mt-3 flex flex-col items-start gap-3">
        <svg id={id} xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${W} ${H}`} className="h-auto w-full max-w-[360px] rounded-sm border border-(--border)" role="img" aria-label={`${ymLabel(ym)}${people}在日本住最多的 5 個都道府縣`}>
          <rect width={W} height={H} fill="#fafaf8" />
          <text x={40} y={66} fontFamily={FONT} fontSize={20} fill="#6b6b6b">
            {ymLabel(ym)}・日本住宿統計
          </text>
          <text x={40} y={112} fontFamily={SERIF} fontSize={34} fill="#1a1a1a">
            {people}住最多的 5 個縣
          </text>
          {jp !== null && (
            <text x={40} y={150} fontFamily={FONT} fontSize={18} fill="#6b6b6b">
              全日本 {fmtCount(jp)} 人泊・占外國旅客 {fmtShare(jpShare)}
            </text>
          )}
          {top.map((x, k) => {
            const y = 200 + k * 84;
            const w = ((x.count ?? 0) / max) * 300;
            return (
              <g key={x.i}>
                <text x={40} y={y + 22} fontFamily={FONT} fontSize={22} fill="#1a1a1a">
                  {k + 1}. {prefecture(codeAt(x.i)).zh}
                </text>
                <rect x={40} y={y + 36} width={300} height={14} rx={2} fill="#f0ede8" />
                <rect x={40} y={y + 36} width={Math.max(2, w)} height={14} rx={2} fill={ACCENT} />
                <text x={354} y={y + 49} fontFamily={FONT} fontSize={18} fill="#1a1a1a">
                  {fmtCount(x.count)} 人泊
                </text>
                <text x={W - 40} y={y + 22} fontFamily={FONT} fontSize={16} fill="#6b6b6b" textAnchor="end">
                  占外國旅客 {fmtShare(x.share)}
                </text>
              </g>
            );
          })}
          <text x={40} y={H - 54} fontFamily={FONT} fontSize={14} fill="#6b6b6b">
            資料：觀光廳「宿泊旅行統計調査」第 2 次速報（{rec.b === "room20" ? "客室 20 室以上" : "從業者 10 人以上"}的設施）
          </text>
          <text x={40} y={H - 30} fontFamily={FONT} fontSize={14} fill={ACCENT}>
            {host}/tools/japan-stays
          </text>
        </svg>
        <CardDownload svgId={id} file={`japan-stays-${nat}-${ym}`} width={W * 2} height={H * 2} />
      </div>
    </details>
  );
}
