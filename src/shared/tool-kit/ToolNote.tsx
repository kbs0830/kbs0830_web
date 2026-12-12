import type { ReactNode } from "react";
import type { Locale } from "@/shared/i18n/config";

// 每個工具頁最下面的一段（資料從哪來、這個工具怎麼做的：工具帶流量、作品集接住流量，決策表 J 系列的共同規則）。
// 2026-12-07 頁尾瘦身：使用者「能不能讓頁面不要那麼亂，尤其小工具」。頁尾只剩：接著用（NextSteps，最多 2 個）→ 常見問答（ToolFaq，收合，最多 3 題）→ 這裡的出處（收合）。
// 拿掉：「同類小工具」那串卡片（MoreTools，要找別的工具用頁首「返回小工具」或選單）、泛用的「相關記事」（RelatedLinks 的工具頁版）。
// 出處、說明文字整段放進一個預設收合的 <details>（內容還在 HTML 裡，搜尋引擎照讀）。href 參數保留（舊呼叫端還在傳），不再用。
const LABEL = { "zh-Hant": "出處與說明", en: "Sources & notes", ja: "出典・補足" } as const;

export default function ToolNote({ children, related, locale = "zh-Hant" }: { children: ReactNode; related?: ReactNode; href?: string; locale?: Locale }) {
  return (
    <details data-tool-footer className="group/note border-t border-b border-(--border)">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 text-sm font-light text-(--muted) [&::-webkit-details-marker]:hidden">
        <span>{LABEL[locale]}</span>
        <span aria-hidden className="shrink-0 transition-transform duration-300 ease-(--ease-ma) group-open/note:rotate-45">
          +
        </span>
      </summary>
      <div className="pb-4 text-xs text-(--muted) font-light leading-relaxed space-y-2">{children}
        {related}
      </div>
    </details>
  );
}
