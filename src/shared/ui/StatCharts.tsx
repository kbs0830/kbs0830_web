// 統計頁共用的小圖表（Server Component、純 SVG／CSS、零 JS）：/stats 訪客分析、/radar 自家雷達
// 2026-11-21 從 stats/page.tsx 抽出來（/radar 要用同一套樣式）

import type { ReactNode } from "react";
import { nf } from "@/shared/format";
import Hint from "@/shared/ui/Hint";
import DotList from "@/shared/ui/DotList";


/** height：給定高度（例 "h-40"）時圖表不再跟著寬度等比放大，寬版面裡才不會變成一大片（雷達站作品頁的小圖，TODO M14） */
/** maxLabel：最高柱的數值標尺（例「最多 7 架」），畫在圖的右上角，最高柱頂端對一條淡虛線（2026-12-07，沒有標尺看不出一根柱子代表多少） */
/** peak：標出最高那根柱子（2026-12-08，A21s 實機：手機沒有 hover，讀不出哪個小時最高）——文字貼在那根柱子正上方（取代右上角的 maxLabel），其餘柱子淡一點；
 *  並列最高時標第一根。文字靠近左右邊時貼邊對齊，不會被切掉。純百分比定位、沒有 JS */
export function BarChart({ bars, caption, label, height, maxLabel, peak, valueLabels }: { bars: { key: string; value: number; title: string }[]; caption: ReactNode; label: string; height?: string; maxLabel?: string; peak?: { index: number; text: string }; valueLabels?: boolean }) {
  const max = Math.max(1, ...bars.map((b) => b.value));
  const W = 600;
  const H = 140;
  const gap = bars.length > 24 ? 4 : 6;
  const bw = (W - gap * (bars.length - 1)) / bars.length;
  return (
    <figure>
      {peak ? (
        <p className="relative mb-1 h-4 text-[11px] leading-4 font-mono text-(--muted)">
          <span
            className="absolute whitespace-nowrap"
            style={{ left: `${((peak.index * (bw + gap) + bw / 2) / W) * 100}%`, transform: `translateX(${peak.index / bars.length < 0.25 ? "-8%" : peak.index / bars.length > 0.75 ? "-92%" : "-50%"})` }}
          >
            {peak.text}
          </span>
        </p>
      ) : (
        maxLabel && <p className="mb-1 text-right text-[11px] font-mono text-(--muted)">{maxLabel}</p>
      )}
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className={`w-full ${height ?? "h-auto"}`}
        preserveAspectRatio={height ? "none" : undefined}
        role="img"
        aria-label={label}
      >
        {bars.map((b, i) => {
          const h = Math.max(b.value > 0 ? 2 : 0, (b.value / max) * (H - 4));
          return (
            <rect key={b.key} x={i * (bw + gap)} y={H - h} width={bw} height={h} rx={1} style={{ fill: "var(--accent)" }} opacity={peak ? (i === peak.index ? 1 : 0.55) : 0.85}>
              <title>{b.title}</title>
            </rect>
          );
        })}
        {(maxLabel || peak) && <line x1={0} x2={W} y1={4} y2={4} strokeDasharray="3 4" style={{ stroke: "var(--border)" }} vectorEffect="non-scaling-stroke" />}
        <line x1={0} x2={W} y1={H - 0.5} y2={H - 0.5} style={{ stroke: "var(--border)" }} vectorEffect="non-scaling-stroke" />
      </svg>
      {/* valueLabels（2026-12-13，Meta AI P1-16）：每根柱子下面直接寫數字，手機沒有 hover 也讀得到；0 用點、不吵。
          欄寬＝總寬 ÷ 柱數，跟 svg 的柱子等距（preserveAspectRatio none 時兩者同比例縮放） */}
      {valueLabels && (
        <div aria-hidden className="mt-1 grid text-center font-mono text-[9px] tracking-tighter leading-4 text-(--muted) sm:text-[11px] sm:tracking-normal" style={{ gridTemplateColumns: `repeat(${bars.length}, minmax(0, 1fr))` }}>
          {bars.map((b) => (
            <span key={b.key} className={b.value > 0 ? "text-(--text)" : undefined}>
              {b.value > 0 ? b.value : "·"}
            </span>
          ))}
        </div>
      )}
      <figcaption className="flex justify-between text-[11px] text-(--muted) font-mono mt-2">{caption}</figcaption>
    </figure>
  );
}

export function Share({ label, value, total }: { label: string; value: number; total: number }) {
  const pct = total > 0 ? (value / total) * 100 : 0;
  return (
    // 手機（<640px）：標籤吃剩下的寬度、長條固定 4.5rem（2026-11-30 A21s 截圖：7rem 的標籤欄把「A320neo（A20N）」「手機精簡版（Canvas 2D）」
    // 截成「A320neo（A2…」，括號裡的代碼看不到）。411px 寬時標籤從 112px 變約 195px，高度不變；桌機照舊
    <li className="grid grid-cols-[minmax(0,1fr)_4.5rem_4.5rem] sm:grid-cols-[minmax(0,7rem)_1fr_4.5rem] items-center gap-3 py-2">
      <span className="text-[15px] sm:text-sm font-light text-(--text) truncate">{label}</span>
      <span className="h-1.5 bg-(--surface) rounded-full overflow-hidden">
        <span className="block h-full bg-(--accent) rounded-full" style={{ width: `${pct}%` }} />
      </span>
      <span className="text-xs text-(--muted) font-mono text-right">
        {nf.format(value)} <span>{pct.toFixed(0)}%</span>
      </span>
    </li>
  );
}

export function ShareList({ entries, total }: { entries: [string, number][]; total: number }) {
  return (
    <ul className="border-y border-(--border) divide-y divide-(--border)">
      {entries.map(([k, v]) => (
        <Share key={k} label={k} value={v} total={total} />
      ))}
    </ul>
  );
}

// 格子數不是欄數的倍數時，最後一格撐滿那一列（2026-12-01 A21s 全站掃描）：格線是 dl 的底色從 gap 透出來，
// 空出來的格子會整塊露出底色——/2026「訪客」3 格，手機 2 欄、桌機 4 欄都多出一塊灰色方塊。
// 桌機欄數跟著格子數走：1～4 格就 1～4 欄，再多用 4 欄（剛好 3 的倍數就 3 欄，例如 6 格排成 3×2）
const SM_COLS = ["", "sm:grid-cols-1", "sm:grid-cols-2", "sm:grid-cols-3", "sm:grid-cols-4"] as const;
const SM_SPAN = ["", "sm:col-span-1", "sm:col-span-2", "sm:col-span-3", "sm:col-span-4"] as const;

function tileLayout(n: number, phoneRows: boolean) {
  const cols = n <= 4 ? n : n % 4 === 0 ? 4 : n % 3 === 0 ? 3 : 4;
  const rest = n % cols;
  // 手機固定 2 欄：奇數格最後一格佔整列；桌機最後一列剩幾格，最後一格就補滿剩下的欄
  // phoneRows：手機一格一列，不需要佔兩欄
  const last = `${n % 2 && !phoneRows ? "col-span-2" : ""} ${SM_SPAN[rest ? cols - rest + 1 : 1]}`;
  return { grid: SM_COLS[cols], last };
}

/** items：[數字, 標籤, 說明?]——有說明的話標籤旁邊多一個「?」（Hint，TODO O2）；idPrefix 讓同一頁兩組 Tiles 的泡泡 id 不撞 */
// lang（工具 B 組）跟 locale（工具 A 組）是同一件事：英文頁給 "en"，兩種寫法都收
// phoneRows（2026-12-07）：手機（<640px）一格一列、標籤在左數字在右。3 格卡片在 2 欄裡會排成「上二下一」，
// 欄寬只剩約 150px，「停機時間 · Downtime」被迫換行；桌機照舊
export function Tiles({ items, idPrefix = "tile", lang: langProp, locale, phoneRows = false }: { items: [string, string, ReactNode?][]; idPrefix?: string; lang?: "en"; locale?: "zh-Hant" | "en"; phoneRows?: boolean }) {
  const lang = langProp ?? (locale === "en" ? "en" : undefined);
  const { grid, last } = tileLayout(items.length, phoneRows);
  return (
    <dl className={`grid ${phoneRows ? "grid-cols-1" : "grid-cols-2"} ${grid} gap-px bg-(--border) border border-(--border) rounded-sm overflow-hidden mb-12`}>
      {items.map(([value, label, hint], i) => (
        <div key={label} className={`bg-(--bg) px-4 py-4 flex flex-col-reverse ${phoneRows ? "max-sm:flex-row max-sm:items-baseline max-sm:justify-between max-sm:gap-4 max-sm:py-3" : ""} ${i === items.length - 1 ? last : ""}`}>
          {/* balance：兩行的標籤平均分（「訪日台灣旅／客」→「2026 年 1–10 月／訪日台灣旅客」）；pretty 遇到後面的「?」會判斷錯 */}
          <dt className="text-[11px] text-(--muted) font-mono tracking-wide text-balance">
            {/* 「A · B」放不下時「·」不掛在行尾／行首（320px，2026-12-01 Chrome 檢查）：用 DotList；「?」跟在最後一段後面 */}
            <DotList
              items={label.split(" · ").map((part, j, all) =>
                j === all.length - 1 && hint ? (
                  <>
                    {part}
                    <Hint id={`${idPrefix}-${i}`} label={label} lang={lang}>
                      {hint}
                    </Hint>
                  </>
                ) : (
                  part
                ),
              )}
            />
          </dt>
          {/* break-keep：「1,106 架次」窄的時候只在空白折，不會變成「1,106 架／次」 */}
          <dd className={`text-xl font-light text-(--text) font-mono mb-1 break-keep ${phoneRows ? "max-sm:mb-0 max-sm:shrink-0" : ""}`}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
