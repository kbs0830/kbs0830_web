import type { ReactNode } from "react";

// 結論句（2026-12-03，parts/18.md §10.2 #5）：每個結果區最上面一句白話答案。句子由呼叫端從資料用模板組（例：features/thsr/lib/answers.ts），不要寫死。
// tone：empty＝查不到（說明為什麼＋下一步）、error＝資料抓不到（--warn）。sub：一行條件或補充（星期、表定／即時、資料時間）。
export default function AnswerLead({ children, sub, tone = "normal" }: { children: ReactNode; sub?: ReactNode; tone?: "normal" | "empty" | "error" }) {
  return (
    <div className="mb-6">
      <p className={`text-pretty text-lg font-light leading-relaxed sm:text-xl ${tone === "error" ? "text-(--warn)" : "text-(--text)"}`}>{children}</p>
      {sub && <p className="mt-1.5 text-xs font-light leading-relaxed text-(--muted)">{sub}</p>}
    </div>
  );
}
