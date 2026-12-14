import { colophonEdgeLabelEn } from "@/features/ops/lib/colophon-en";

// /colophon 的架構圖（TODO A8，2026-11-21；2026-12-14 從 ColophonView.tsx 搬出來給首頁桌機「02 Live · 仕組み」共用）。
// 純畫圖、不碰伺服器：方塊的字與即時數字由呼叫端給（features/ops/lib/colophon-nodes.ts）。
// 點方塊：/colophon 跳到同頁下面的說明卡（#id，CSS :target）；首頁傳 hrefBase="/colophon" 連過去。

export const MAIN_X = 20;
export const SIDE_X = 350;
const W_MAIN = 290;
const W_SIDE = 250;
const H = 64;

/** 圖上一個方塊需要的欄位（NodeDef 的子集，首頁 API 只送這些） */
export type DiagramNode = { id: string; x: number; y: number; title: string; live: string };

/** 方塊之間的線：[起點 x, y, 終點 x, y] 或折線點列 */
const EDGES: { d: string; label?: string; ly?: number; dashed?: boolean }[] = [
  { d: `M165 74 V100` },
  { d: `M165 164 V190` },
  { d: `M165 254 V280` },
  { d: `M165 344 V370` },
  { d: `M165 434 V460` },
  { d: `M350 312 H310`, label: "每 5 分", ly: 326 },
  { d: `M475 280 V254`, dashed: true },
  { d: `M350 402 H310`, label: "部署" },
  { d: `M310 492 H350`, label: "每天", dashed: true },
  { d: `M350 132 H332 V296 H310`, dashed: true },
];

export default function ColophonDiagram({ items, en, hrefBase = "", className = "w-full h-auto" }: { items: DiagramNode[]; en: boolean; hrefBase?: string; className?: string }) {
  return (
    <svg viewBox="0 0 620 534" className={className} role="group" aria-label={en ? "Architecture diagram of this site: select a box for details" : "本站架構圖：點方塊看說明"}>
      <defs>
        <marker id="arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0 L8 4 L0 8 z" style={{ fill: "var(--muted)" }} />
        </marker>
      </defs>
      {EDGES.map((e) => (
        <g key={e.d}>
          <path
            d={e.d}
            fill="none"
            style={{ stroke: "var(--muted)" }}
            strokeWidth={1}
            strokeDasharray={e.dashed ? "3 3" : undefined}
            markerEnd="url(#arrow)"
          />
          {e.label && (
            <text x={330} y={e.ly ?? Number(/ (\d+)/.exec(e.d)?.[1]) - 6} textAnchor="middle" fontSize={10} className="fill-(--muted) font-mono">
              {en ? colophonEdgeLabelEn[e.label] : e.label}
            </text>
          )}
        </g>
      ))}
      {items.map((n) => {
        const w = n.x === MAIN_X ? W_MAIN : W_SIDE;
        return (
          <a key={n.id} href={`${hrefBase}#${n.id}`} aria-label={en ? `${n.title}: ${n.live}` : `${n.title}：${n.live}`} className="group outline-hidden">
            <rect
              x={n.x}
              y={n.y}
              width={w}
              height={H}
              rx={3}
              className="fill-(--bg) stroke-(--border) group-hover:stroke-(--accent) group-focus-visible:stroke-(--accent) transition-colors"
              strokeWidth={1.2}
            />
            <text x={n.x + 14} y={n.y + 27} fontSize={15} className="fill-(--text) font-serif">
              {/* 結尾空白畫面上看不到（SVG 會收掉），但讀文字時兩個 <text> 才不會黏成「CloudflareCDN」：
                  英文開頭的 live（例如沒有 Cloudflare 數字時的「CDN · WAF」）會被 axe 判成 label-content-name-mismatch */}
              {`${n.title} `}
            </text>
            <text x={n.x + 14} y={n.y + 48} fontSize={11.5} className="fill-(--accent) font-mono">
              {n.live}
            </text>
          </a>
        );
      })}
    </svg>
  );
}

