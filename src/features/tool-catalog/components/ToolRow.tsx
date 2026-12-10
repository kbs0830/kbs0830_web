import Link from "next/link";
import type { Route } from "next";
import FavButton from "./FavButton";

// /tools（與 /en/tools）總覽的一列（2026-12-01 改版；2026-12-03 包 B 加英文版）。沒有 hook、沒標 "use client"：頁面（server）跟「我的收藏」（client）共用。
// 連結的文字只有工具名（無障礙名稱＝「台日航空旅客統計」，E2E 用 exact 找），整列可點靠 after:inset-0 把點擊範圍撐滿；
// 英文名、「新」、一句話都在連結外面，星號按鈕浮在上面（z-10）。
// 手機一列約 56px（名稱＋一行說明），390px 一個畫面看得到 10 個左右；點擊範圍整列，遠大於 44px。
// href 是中文網址（收藏、搜尋篩選的 key，中英文共用一份收藏）；link 是這個語言要連去的網址。
// kids（2026-12-10 清單合併）：這張卡底下的相關工具，一行小連結（網址照舊、各自有頁）。連結浮在整列的點擊範圍上面（relative z-10），各自 44px 高。
export type RowKid = { href: Route; link: Route; name: string };
export type RowTool = { href: Route; link: Route; name: string; sub?: string; line: string; isNew?: boolean; kids?: RowKid[] };

export default function ToolRow({ t, en = false }: { t: RowTool; en?: boolean }) {
  return (
    <li data-tool={t.href} className="group relative flex items-center gap-1 border-b border-(--border) min-h-14">
      <div className="flex-1 min-w-0 py-2.5">
        <p className="flex items-baseline gap-x-2.5 flex-wrap">
          <Link
            href={t.link}
            className="text-[15px] font-light text-(--text) group-hover:text-(--accent) transition-colors outline-hidden after:absolute after:inset-0 after:content-[''] after:rounded-sm focus-visible:after:outline-2 focus-visible:after:outline-(--accent) focus-visible:after:-outline-offset-2"
          >
            {t.name}
          </Link>
          {t.sub && <span className="hidden sm:inline text-[11px] text-(--muted) font-mono tracking-wider">{t.sub}</span>}
          {t.isNew && <span className="text-[10px] text-(--accent) font-mono border border-(--accent) rounded-sm px-1 leading-4">{en ? "New" : "新"}</span>}
        </p>
        <p className="mt-0.5 text-[13px] font-light text-(--muted) leading-snug line-clamp-2 sm:line-clamp-1">{t.line}</p>
        {t.kids && t.kids.length > 0 && (
          <ul aria-label={en ? `Related to ${t.name}` : `${t.name}的相關工具`} className="relative z-10 -mb-1.5 mt-0.5 flex flex-wrap items-center gap-x-1 text-xs font-light">
            <li aria-hidden className="mr-1 font-mono text-[11px] text-(--muted)">
              {en ? "+" : "＋"}
            </li>
            {t.kids.map((k) => (
              <li key={k.href}>
                <Link
                  href={k.link}
                  data-tool-kid={k.href}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center px-1.5 text-(--muted) underline decoration-(--border) underline-offset-4 transition-colors hover:text-(--accent) hover:decoration-(--accent) focus-visible:outline-2 focus-visible:outline-(--accent) focus-visible:-outline-offset-2"
                >
                  {k.name}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      <FavButton href={t.href} name={t.name} en={en} />
    </li>
  );
}
