"use client";

import AnswerBar from "@/shared/tool-kit/AnswerBar";

// 手機底部浮動合計條（2026-12-12，從租屋試算抽出來，買房持有成本也用）。
// 2026-12-13 泛化成 AnswerBar（答案摘要列，別的工具頁也用）；這支保留原本的 props，行為不變：
// 明細（detailId）還在畫面下方時浮一條合計，明細進到畫面或捲過去就收起來。
export default function FloatingTotal({ detailId, ...rest }: { name: string; detailId: string; label: string; value: string; sub?: string; spoken: string; go: string }) {
  return <AnswerBar targetId={detailId} {...rest} />;
}
