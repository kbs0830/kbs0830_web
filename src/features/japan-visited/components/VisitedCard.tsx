import { PREFECTURES, TILE_COLS } from "@/shared/japan-map/prefectures";
import { SITE_URL } from "@/shared/site/site";
import { LEVEL_LABEL, LEVELS, pct, type Level, type Summary, type TwView } from "@/features/japan-visited/lib/model";

// 分享圖卡（4:5，下載成 1080×1350 PNG，IG／Threads 直接能貼）：方塊地圖＋踏破率＋稱號＋八地方＋台灣人視角一句。
// 圖卡是獨立的 SVG（下載時抓不到網頁的 CSS 變數跟字型），顏色寫死淺色版（強調色 #2d5a8e 跟底色 #f0ede8 照 levelFill 的比例先混好）、字型用系統字（照 japan-stays 的 StaysCard）。

export const CARD_ID = "japan-visited-card";
const W = 540;
const H = 675;
const FONT = "'Noto Sans TC','Microsoft JhengHei','PingFang TC',sans-serif";
const SERIF = "'Noto Serif JP','Noto Serif TC','PMingLiU',serif";
const ACCENT = "#2d5a8e";
const host = SITE_URL.replace(/^https?:\/\//, "");
/** 跟 model.ts 的 LEVEL_MIX（90／60／35%）與「沒去過」中性灰同一組比例，在淺色底色上先算好 */
const FILL: Record<Level, string> = { 3: "#416997", 2: "#7b95b2", 1: "#acb9c8", 0: "#e0ddd9" };
const INK: Record<Level, string> = { 3: "#ffffff", 2: "#1a1a1a", 1: "#1a1a1a", 0: "#6b6b6b" };

const CELL = 25;
const GAP = 3;
const MX = 32;
const MY = 196;

export default function VisitedCard({ visits, s, tw, name }: { visits: readonly Level[]; s: Summary; tw: TwView; name: string }) {
  const who = name ? `${name} 的` : "我的";
  const mapW = TILE_COLS * (CELL + GAP) - GAP;
  const rx = MX + mapW + 28; // 右欄
  return (
    <svg id={CARD_ID} xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${W} ${H}`} className="h-auto w-full max-w-[360px] rounded-sm border border-(--border)" role="img" aria-label={`${who}日本踏破地圖：${s.visited} / 47 縣，${s.tier.title}`}>
      <rect width={W} height={H} fill="#fafaf8" />
      <text x={MX} y={56} fontFamily={FONT} fontSize={18} fill="#6b6b6b">
        {who}日本 47 都道府縣踏破地圖
      </text>
      <text x={MX} y={112} fontFamily={SERIF} fontSize={48} fill="#1a1a1a">
        {s.visited}
        <tspan fontSize={24} fill="#6b6b6b" dx={6}>
          / 47 縣
        </tspan>
        <tspan fontSize={30} fill={ACCENT} dx={14}>
          {pct(s.rate)}
        </tspan>
      </text>
      <text x={MX} y={150} fontFamily={SERIF} fontSize={24} fill={ACCENT}>
        {s.tier.title}
        {tw.style && (
          <tspan fontFamily={FONT} fontSize={16} fill="#6b6b6b" dx={10}>
            {tw.style.name}
          </tspan>
        )}
      </text>

      {PREFECTURES.map((p, i) => {
        const lv = visits[i] ?? 0;
        const x = MX + p.tile[0] * (CELL + GAP);
        const y = MY + p.tile[1] * (CELL + GAP);
        return (
          <g key={p.code}>
            <rect x={x} y={y} width={CELL} height={CELL} rx={3} fill={FILL[lv]} />
            <text x={x + CELL / 2} y={y + CELL / 2 + 3.5} textAnchor="middle" fontFamily={FONT} fontSize={9.5} fill={INK[lv]}>
              {p.short}
            </text>
          </g>
        );
      })}

      {/* 左上空白角落：圖例 */}
      {LEVELS.slice(0, 3).map((lv, k) => (
        <g key={lv}>
          <rect x={MX} y={MY + k * 24} width={14} height={14} rx={2} fill={FILL[lv]} />
          <text x={MX + 20} y={MY + k * 24 + 12} fontFamily={FONT} fontSize={14} fill="#1a1a1a">
            {LEVEL_LABEL[lv]} {s.by[lv]}
          </text>
        </g>
      ))}

      <text x={rx} y={MY + 10} fontFamily={FONT} fontSize={14} fill="#6b6b6b">
        八地方踏破
      </text>
      {s.regions.map((r, k) => {
        const y = MY + 30 + k * 38;
        const bw = W - MX - rx;
        return (
          <g key={r.region.key}>
            <text x={rx} y={y + 12} fontFamily={FONT} fontSize={14} fill="#1a1a1a">
              {r.region.zh}
            </text>
            <text x={W - MX} y={y + 12} textAnchor="end" fontFamily={FONT} fontSize={13} fill={r.done ? ACCENT : "#6b6b6b"}>
              {r.done ? "制霸" : `${r.visited}/${r.total}`}
            </text>
            <rect x={rx} y={y + 19} width={bw} height={6} rx={2} fill="#ebe7e1" />
            <rect x={rx} y={y + 19} width={Math.max(r.visited ? 3 : 0, bw * r.rate)} height={6} rx={2} fill={ACCENT} />
          </g>
        );
      })}

      <text x={MX} y={H - 74} fontFamily={FONT} fontSize={15} fill="#1a1a1a">
        台灣人在日本住的每 100 晚，有 {Math.round(tw.coverage * 100)} 晚在我去過的縣
      </text>
      <text x={MX} y={H - 50} fontFamily={FONT} fontSize={13} fill="#6b6b6b">
        經縣值 {s.score} / 141（住過 3・玩過 2・路過 1）
      </text>
      <text x={MX} y={H - 26} fontFamily={FONT} fontSize={14} fill={ACCENT}>
        {host}/tools/japan-visited
      </text>
    </svg>
  );
}
