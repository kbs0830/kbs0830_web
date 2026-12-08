import type { ReactNode } from "react";

// 圖＋圖說的外框（2026-12-03，parts/18.md §10.1-1）：上面一行標題、圖、下面圖說（這張圖在講什麼、怎麼讀）。
// scroll：圖比畫面寬時可以橫向捲動，並顯示「← 左右滑動看全圖 →」提示（只在手機顯示）。
export default function ChartFigure({
  title,
  caption,
  children,
  scroll = false,
  scrollHint,
  className = "",
}: {
  title?: ReactNode;
  caption: ReactNode;
  children: ReactNode;
  scroll?: boolean;
  scrollHint?: string;
  className?: string;
}) {
  return (
    <figure className={`my-8 ${className}`}>
      {title && <p className="mb-3 text-sm font-normal text-(--text)">{title}</p>}
      {scroll ? (
        <>
          <div className="filter-scroll -mx-6 overflow-x-auto px-6 sm:mx-0 sm:px-0">{children}</div>
          {scrollHint && <p className="mt-1 text-xs font-mono text-(--muted) sm:hidden">{scrollHint}</p>}
        </>
      ) : (
        children
      )}
      <figcaption className="mt-3 text-xs font-light leading-relaxed text-(--muted)">{caption}</figcaption>
    </figure>
  );
}
