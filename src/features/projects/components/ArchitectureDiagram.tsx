import "server-only";
import fs from "node:fs";
import type { CSSProperties } from "react";
import path from "node:path";
import { diagramKey } from "@/features/projects/lib/diagram-key";
import DiagramFrame from "@/features/projects/components/DiagramFrame";
import MermaidDiagram from "@/features/projects/components/MermaidDiagram";

// 作品頁的圖（架構圖、段落附圖）。Server Component：build 時讀 scripts/render-diagrams.mjs 預先畫好的 SVG
// 直接嵌進 HTML（亮色、暗色兩份都放，globals.css 依 data-theme 只顯示一份），訪客不用下載 mermaid、
// 切換主題也會跟著變。還沒預先畫好（新改的圖、本機開發沒跑腳本）就退回瀏覽器端即時渲染。
//
// 手機上的大圖（2026-12-08，多張圖的作品頁）：mermaid 的 SVG 是 width=100%＋max-width＝原始寬，窄螢幕會整張縮小，
// 700px 寬的流程圖縮到 360px 時 13px 的字只剩 6px。所以縮到原始寬的 MIN_SCALE 就不再縮，改成圖框裡左右捲動
// （捲的是圖框自己，整頁不會左右滑；overflow-320 測試擋的是整頁）。會捲的圖在手機上多一行「可左右滑動」提示，一開始捲到中間（DiagramFrame）。
const dir = path.join(/* turbopackIgnore: true */ process.cwd(), "src", "generated", "diagrams");

/** 最多縮到原始大小的幾成（13px × 0.8 ≈ 10.4px，手機上還讀得到） */
const MIN_SCALE = 0.8;
/** 手機圖框內可用寬度（390px 螢幕扣掉頁面左右留白＋圖框 padding，約 310px）：超過才顯示「可左右滑動」 */
const PHONE_WIDTH = 310;

function read(key: string, theme: "light" | "dark") {
  try {
    return fs.readFileSync(path.join(dir, `${key}-${theme}.svg`), "utf8");
  } catch {
    return null;
  }
}

/** SVG 的原始寬（mermaid 寫在 style 的 max-width，沒有就看 viewBox） */
function naturalWidth(svg: string): number | null {
  const m = svg.match(/max-width:\s*([\d.]+)px/) ?? svg.match(/viewBox="[\d.-]+ [\d.-]+ ([\d.]+) [\d.]+"/);
  return m ? Number(m[1]) : null;
}

export default function ArchitectureDiagram({
  chart,
  title,
  caption,
  figure,
  en = false,
}: {
  chart: string;
  /** 圖的標題（段落附圖才有；架構圖用上面的小標題就好） */
  title?: string;
  caption?: string;
  /** 圖號：整頁兩張以上的圖才有 */
  figure?: number;
  en?: boolean;
}) {
  const key = diagramKey(chart);
  const light = read(key, "light");
  const dark = read(key, "dark");
  const width = light ? naturalWidth(light) : null;
  const minWidth = width ? Math.round(width * MIN_SCALE) : null;
  const scrolls = !!minWidth && minWidth > PHONE_WIDTH;
  const label = figure ? (en ? `Fig. ${figure}` : `圖 ${figure}`) : null;

  const frameClass =
    "overflow-x-auto overscroll-x-contain rounded-sm border border-(--border) bg-(--surface) p-4 [&_svg]:mx-auto [&_svg]:min-w-(--diagram-min)";
  const frameStyle = minWidth ? ({ "--diagram-min": `${minWidth}px` } as CSSProperties) : undefined;
  const svgs =
    light && dark ? (
      <>
        <div className="diagram-light" dangerouslySetInnerHTML={{ __html: light }} />
        <div className="diagram-dark" dangerouslySetInnerHTML={{ __html: dark }} />
      </>
    ) : null;
  const body = !svgs ? (
    <MermaidDiagram chart={chart} en={en} />
  ) : scrolls ? (
    // 會捲的圖：一開始捲到中間（DiagramFrame 是唯一的 client 部分）
    <DiagramFrame className={frameClass} style={frameStyle} label={title ?? (en ? "Diagram" : "圖")}>
      {svgs}
    </DiagramFrame>
  ) : (
    <div className={frameClass} style={frameStyle}>
      {svgs}
    </div>
  );

  if (!title && !caption && !label) return <div className="my-2">{body}</div>;

  // 層次（2026-12-08 Gemini 審查）：段落小標（等寬、靛藍、大寫）→ 圖號＋圖標題（內文字體、深色）→ 圖框 → 圖說（灰、細）。
  // 圖標題跟段落小標原本都是等寬小字、看起來像兩個同級標題；檔案路徑改放圖說，標題在手機上維持一行左右
  return (
    <figure className="my-2">
      {(title || label) && (
        <p className="mb-2.5 text-[13px] text-(--text) leading-snug">
          {label && <span className="font-mono text-xs text-(--accent) mr-2">{label}</span>}
          {title}
        </p>
      )}
      {/* 「可以左右滑」放在圖框上面：圖比一個手機螢幕還高，放下面進到圖時根本看不到 */}
      {scrolls && <p className="sm:hidden mb-1.5 text-[11px] font-light text-(--muted)">{en ? "← Wide diagram: swipe sideways →" : "← 圖比較寬，可以左右滑動 →"}</p>}
      {body}
      {caption && <figcaption className="max-w-2xl mt-2.5 wrap-anywhere text-[13px] font-light text-(--muted) leading-relaxed">{caption}</figcaption>}
    </figure>
  );
}
