"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

// 會左右捲的圖框（2026-12-08，ArchitectureDiagram 用）：手機上比圖框寬的流程圖，一開始就捲到中間。
// 流程圖的主線多半在中間偏右（左邊常是「不部署」「直接回」這種短分支），靠左對齊時第一眼是半張空白（Gemini 審查意見）。
// 只做這一件事；SVG 本身由 Server Component 預先畫好當 children 傳進來。
export default function DiagramFrame({ className, style, label, children }: { className: string; style?: CSSProperties; label: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el && el.scrollWidth > el.clientWidth) el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
  }, []);
  return (
    // 會捲的圖框要能用鍵盤捲（axe scrollable-region-focusable）
    <div ref={ref} className={className} style={style} tabIndex={0} role="group" aria-label={label}>
      {children}
    </div>
  );
}
