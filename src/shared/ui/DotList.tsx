import type { ReactNode } from "react";

// 「A · B · C」放不下要換行時，「·」不會掛在上一行行尾、也不會出現在下一行開頭（2026-11-30，Galaxy A21s 全站截圖：
// /ask/private、/airports、/accessibility 的標題，/flights 的班號清單、雷達卡片的「最多同時 · Peak」）。
// 做法（globals.css .dot-list）：每一項前面留 --dot-gap（預設 1.4em、手機 0.84em）寬的空間畫「·」，整列往左偏移同樣寬度、外層把左邊裁掉——
// 每一行第一項的「·」剛好落在被裁掉的地方。一行放得下時跟原本「A · B」一樣。Server Component 也能用（沒有 JS）。
export default function DotList({ items, className = "" }: { items: ReactNode[]; className?: string }) {
  return (
    <span className={`dot-list ${className}`}>
      <span>
        {items.map((item, i) => (
          <span key={i}>{item}</span>
        ))}
      </span>
    </span>
  );
}
