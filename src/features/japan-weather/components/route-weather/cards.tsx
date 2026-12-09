import type { ReactNode } from "react";
import type { Route } from "next";
import Link from "next/link";

// 互連卡片的共用外觀（2026-12-07）：一張卡＝小標＋一句白話結論＋連結，不放表格。
// 連結整列可點、至少 44px 高；hover 底色換 accent-light、箭頭往右移一點，鍵盤對焦是全站的 :focus-visible 外框（globals.css）。
// prefetch={false}（2026-12-07 實測）：卡片＋側欄一進畫面就有十幾個連結，預設會全部預先載入；第二次換頁時預載卡住（伺服器 10ms 就回了，推測是跟上一頁還沒關的連線搶
// 瀏覽器的 6 條連線），E2E 的 networkidle 等超過 15 秒；改了以後 1 秒內 idle。目的頁都是預先產生的靜態頁，點了才載也很快（同 TransportHeader 的做法）。
// data-track：匿名點擊追蹤（features/stats/lib/usage-tracker.ts 讀 closest("[data-track]")，名稱只收 [a-z0-9._:-]、最長 40）。

export const cardTitle = "mb-2 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase";

export function Card({ title, children, className = "" }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-sm border border-(--border) px-4 py-4 ${className}`}>
      <h2 className={cardTitle}>{title}</h2>
      {children}
    </section>
  );
}

/** 卡片裡的一句結論 */
export function Lead({ children }: { children: ReactNode }) {
  return <p className="text-[15px] font-light text-(--text) leading-relaxed text-pretty">{children}</p>;
}

/** 卡片裡的連結列：左邊文字、右邊箭頭；sub 是右邊的小字（時間、溫度） */
export function CardLink({ href, track, children, sub }: { href: Route; track: string; children: ReactNode; sub?: ReactNode }) {
  return (
    <Link
      href={href}
      prefetch={false}
      data-track={track}
      className="group -mx-2 flex min-h-11 items-center justify-between gap-3 rounded-xs px-2 text-sm font-light text-(--accent) transition-colors hover:bg-(--accent-light)"
    >
      <span className="underline decoration-(--border) underline-offset-4 group-hover:decoration-(--accent)">{children}</span>
      <span className="flex shrink-0 items-center gap-2 font-mono text-xs text-(--muted)">
        {sub}
        <span aria-hidden className="transition-transform group-hover:translate-x-0.5">→</span>
      </span>
    </Link>
  );
}

/** 只在桌機側欄出現的區塊（答案摘要、同類頁面）：手機上答案就在正上方、同類頁面在頁面下方已經有，不重複 */
export function DesktopOnly({ children }: { children: ReactNode }) {
  return <div className="hidden lg:block">{children}</div>;
}

/** 桌機側欄最上面的答案摘要：大字一行＋幾行小字 */
export function AsideSummary({ label, big, lines }: { label: string; big: ReactNode; lines: ReactNode[] }) {
  return (
    <DesktopOnly>
      <div className="border-l-2 border-(--accent) pl-4">
        <p className={cardTitle}>{label}</p>
        <p className="font-serif text-xl font-light text-(--text) leading-snug">{big}</p>
        <ul className="mt-2 space-y-1 text-sm font-light text-(--muted) leading-relaxed">
          {lines.map((l, i) => (
            <li key={i}>{l}</li>
          ))}
        </ul>
      </div>
    </DesktopOnly>
  );
}

/** 桌機側欄的同類頁面清單。cols＝2：短的項目（城市＋溫度）排兩欄，側欄短一半 */
export function AsideLinks({ title, items, cols = 1 }: { title: string; items: { href: Route; label: string; sub?: string; track: string }[]; cols?: 1 | 2 }) {
  if (items.length === 0) return null;
  return (
    <DesktopOnly>
      <nav aria-label={title}>
        <p className={cardTitle}>{title}</p>
        <ul className={cols === 2 ? "grid grid-cols-2 gap-x-4" : undefined}>
          {items.map((x) => (
            <li key={x.href}>
              <Link href={x.href} prefetch={false} data-track={x.track} className="group -mx-2 flex min-h-9 items-center justify-between gap-3 rounded-xs px-2 text-sm font-light text-(--text) transition-colors hover:bg-(--accent-light) hover:text-(--accent)">
                <span>{x.label}</span>
                {x.sub && <span className="shrink-0 font-mono text-xs text-(--muted) group-hover:text-(--accent)">{x.sub}</span>}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </DesktopOnly>
  );
}
