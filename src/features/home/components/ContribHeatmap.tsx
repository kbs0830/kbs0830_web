import type { CSSProperties } from "react";
import type { ContribDay } from "@/features/home/lib/github-contrib";

// 自己畫的 GitHub 貢獻熱力圖（TODO D1，2026-11-28）：SVG，顏色用全站的 --accent 混 --border（深淺色自動跟著走）、沒有白底卡。
// 桌機畫一整年、手機同一張可以左右滑（一開始停在最近的幾週），都是 server 端產生，沒有 JS。每格 <title> 是游標移上去的「N 次貢獻」。
// 資料由呼叫端取（features/home/lib/github-contrib.ts）；抓不到時呼叫端放備案圖。

const CELL = 10;
const GAP = 3;
// 等級 0 用 --border 的灰，1～4 是 --accent 逐漸變濃：顏色在 globals.css 的 .hm-l0～l4（28／52／76／100%）

function weeksOf(days: ContribDay[]) {
  // 第一格補到星期日開頭（GitHub 的欄是日～六）
  const first = new Date(days[0].date + "T00:00:00Z").getUTCDay();
  const cells: (ContribDay | null)[] = [...Array(first).fill(null), ...days];
  const weeks: (ContribDay | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

// 2026-11-29（TODO Q2）：首頁 HTML 瘦身——這張圖原本佔 74KB（HTML 跟 RSC 資料各一份就是 148KB）：
// ① 每格 <rect> 的 fill 是一長串 color-mix(...)，改成等級用 class（色在 globals.css 的 .hm-l0～l4）、格子大小用 CSS（[&_rect]:w-[10px]…），每格只剩 x、y 跟 <title>
// ② 手機不再另外畫一張 20 週的圖：同一張放寬一點、可以左右滑；外層 dir="rtl" 讓捲動位置一開始就在最右邊＝最近的幾週
//    （試過用 <use> 在手機重複桌機那份：<use> 的複本吃不到 Tailwind 的 class，格子畫不出來，放棄）
// en：英文首頁（2026-12-01 雙語版）的月份、每格提示、說明換英文
const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function Chart({ weeks, label, en }: { weeks: (ContribDay | null)[][]; label: string; en: boolean }) {
  const top = 14; // 上面放月份
  const w = weeks.length * (CELL + GAP) - GAP;
  const h = top + 7 * (CELL + GAP) - GAP;
  // 每欄第一天的月份跟上一欄不同才標月份（頭尾太擠的不標）。先算好再畫，render 裡不改變數
  const months = weeks.map((wk) => wk.find(Boolean)?.date.slice(5, 7));
  const labelAt = months.map((m, x) => !!m && x > 0 && x < weeks.length - 2 && m !== months[x - 1]);
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      role="img"
      aria-label={label}
      className="[direction:ltr] h-auto w-(--hm-mobile) max-w-none sm:w-full sm:max-w-(--hm-max) [&_rect]:w-[10px] [&_rect]:h-[10px] [&_rect]:[rx:2px]"
      style={{ "--hm-max": `${w * 1.3}px`, "--hm-mobile": `${Math.round(w * 1.33)}px` } as CSSProperties}
    >
      {weeks.map((wk, x) => (
        <g key={x}>
          {labelAt[x] && (
            <text x={x * (CELL + GAP)} y={9} fontSize={9} className="fill-(--muted) font-mono">
              {en ? MONTHS_EN[Number(months[x]) - 1] : `${Number(months[x])}月`}
            </text>
          )}
          {wk.map((d, y) =>
            d ? (
              <rect key={y} className={`hm-l${d.level}`} x={x * (CELL + GAP)} y={top + y * (CELL + GAP)}>
                <title>{en ? `${d.date}: ${d.count > 0 ? `${d.count} contribution${d.count > 1 ? "s" : ""}` : "no contributions"}` : d.count > 0 ? `${d.date}：${d.count} 次貢獻` : `${d.date}：沒有貢獻`}</title>
              </rect>
            ) : null,
          )}
        </g>
      ))}
    </svg>
  );
}

export default function ContribHeatmap({ user, days, en = false }: { user: string; days: ContribDay[]; en?: boolean }) {
  const weeks = weeksOf(days);
  const total = days.reduce((n, d) => n + d.count, 0);
  const label = en ? `GitHub contributions by ${user} over the past year: ${total} in total` : `${user} 在 GitHub 過去一年的貢獻熱力圖，共 ${total} 次`;
  return (
    <div>
      {/* tabIndex＋role＋名稱：手機上這格會左右捲，鍵盤要能對焦（axe scrollable-region-focusable）。
          2026-12-07 首頁預設分頁改成開発活動、熱力圖一載入就在畫面上，a11y 手機掃描才抓到；之前它在沒選中的分頁裡（hidden）掃不到 */}
      <div
        dir="rtl"
        role="region"
        tabIndex={0}
        aria-label={en ? "Contribution heatmap (scrolls sideways)" : "貢獻熱力圖（可左右捲動）"}
        className="overflow-x-auto sm:overflow-visible [scrollbar-width:none] focus-visible:outline-2 focus-visible:outline-(--accent)"
      >
        <Chart weeks={weeks} label={label} en={en} />
      </div>
      <p className="text-xs text-(--muted) font-light mt-3 font-mono">
        {en ? `${total} contributions in the past year` : `過去一年 ${total} 次貢獻`}<span className="sm:hidden">{en ? " · drag right for earlier →" : " · 往右拖看更早 →"}</span>
      </p>
    </div>
  );
}
