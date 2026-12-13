import type { ReactNode } from "react";

// 不可點的強調（2026-12-13，工具頁模式 3「看起來可點其實不能點」）。
// 規則：accent（--accent）只給「可點」——連結＝accent＋底線、按鈕＝框線或箭頭；
// 不可點的重點字一律不用 accent，改用正文色＋字重，跟周圍 font-light 的內文拉開層次就夠。
// 之前 power-bank 的「✓ 可以」、sakura 的滿開日、jp-holidays 的「人少」都用 accent，使用者手機上以為是連結去點。
// --warn 只給出事的狀態，不能拿來當第二種強調色。
// 大字級的數字（text-2xl 以上）已經靠字級突顯，直接寫 text-(--text) 就好，不必再加字重。
export const emClass = "font-medium text-(--text)";

export default function Em({ children, as: Tag = "strong", className = "" }: { children: ReactNode; /** 狀態標籤這類「不是語意上的重點」用 span */ as?: "strong" | "span"; className?: string }) {
  return <Tag className={`${emClass} ${className}`.trim()}>{children}</Tag>;
}
