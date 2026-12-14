import type { ReactNode } from "react";
import type { Locale } from "@/shared/i18n/config";
import { klookUrl } from "@/shared/site/klook";

// 聯盟連結（2026-12-13 Klook；12/14 改成小型細框列）：左小標「可以在 Klook 買」＋中間商品名＋「聯盟連結」標示＋右箭頭。
// 不是大按鈕、不是橫幅、沒有 logo 或圖片、沒有動畫；框線 --border，hover 變 --accent。高度 ≥44px。放在結果「下一步」的最後，一頁最多 2 個。
// url 空（或不是 https://）就整個不渲染（回 null：不留空白、不放假連結）。新分頁、rel="sponsored nofollow noopener"。
// children 只放商品名（例：全國 JR Pass 7 日），小標由 locale 決定。沒有 hook，Server／Client 元件都能用。設定檔 shared/site/klook.ts，規則見該檔。
const LABEL: Record<Locale, string> = {
  "zh-Hant": "聯盟連結",
  en: "Affiliate link",
  ja: "アフィリエイトリンク",
};
const LEAD: Record<Locale, string> = {
  "zh-Hant": "可以在 Klook 買",
  en: "Buy on Klook",
  ja: "Klookで購入",
};

export default function AffiliateLink({
  url,
  track,
  icon,
  locale = "zh-Hant",
  className = "mt-3",
  children,
}: {
  url: string | null | undefined;
  /** 匿名互動計數的標記（data-track），例：klook-jr-pass */
  track: string;
  /** 商品名前的一個 emoji（裝飾，aria-hidden） */
  icon?: string;
  locale?: Locale;
  className?: string;
  /** 商品名 */
  children: ReactNode;
}) {
  const href = klookUrl(url);
  if (!href) return null;
  return (
    <div className={`print:hidden ${className}`} data-testid="affiliate">
      <a
        href={href}
        target="_blank"
        rel="sponsored nofollow noopener"
        data-track={track}
        className="grid min-h-11 grid-cols-[1fr_auto] items-center gap-x-3 gap-y-0.5 border border-(--border) px-3 py-2 text-(--text) transition-colors hover:border-(--accent) hover:text-(--accent) focus-visible:border-(--accent) sm:flex"
      >
        <span className="col-start-1 row-start-1 shrink-0 text-[11px] font-light text-(--accent)">
          {LEAD[locale]}
        </span>
        <span className="col-start-1 row-start-2 min-w-0 text-sm font-light sm:flex-1">
          {icon && <span aria-hidden>{icon}&nbsp;</span>}
          {children}
        </span>
        <span className="col-start-2 row-start-1 shrink-0 justify-self-end text-[11px] font-light text-(--muted)">
          {LABEL[locale]}
        </span>
        <span
          aria-hidden
          className="col-start-2 row-start-2 shrink-0 justify-self-end text-sm text-(--accent)"
        >
          →
        </span>
      </a>
    </div>
  );
}
