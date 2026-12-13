import type { ReactNode } from "react";
import type { Locale } from "@/shared/i18n/config";
import { klookUrl } from "@/shared/site/klook";

// 聯盟連結（2026-12-13，Klook）：一行小字文字連結，旁邊標「聯盟連結」。不是按鈕、不是卡片、沒有 logo 或圖片，放在結果「下一步」的最後。
// url 空（或不是 https://）就整個不渲染（回 null：不留空白、不放假連結）。連結樣式照全站慣例（accent＋底線），標示用 muted 小字。
// 新分頁、rel="sponsored nofollow noopener"。沒有 hook，Server／Client 元件都能用。設定檔 shared/site/klook.ts，規則見該檔。
const LABEL: Record<Locale, string> = { "zh-Hant": "聯盟連結", en: "Affiliate link", ja: "アフィリエイトリンク" };

export default function AffiliateLink({
  url,
  track,
  locale = "zh-Hant",
  className = "mt-3",
  children,
}: {
  url: string | null | undefined;
  /** 匿名互動計數的標記（data-track），例：klook-jr-pass */
  track: string;
  locale?: Locale;
  className?: string;
  children: ReactNode;
}) {
  const href = klookUrl(url);
  if (!href) return null;
  return (
    <p className={`flex flex-wrap items-center gap-x-2 print:hidden ${className}`} data-testid="affiliate">
      <a
        href={href}
        target="_blank"
        rel="sponsored nofollow noopener"
        data-track={track}
        className="inline-flex min-h-11 items-center text-sm font-light text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent) transition-colors"
      >
        {children}
        <span aria-hidden>&nbsp;→</span>
      </a>
      <span className="text-[11px] font-light text-(--muted)">{LABEL[locale]}</span>
    </p>
  );
}
