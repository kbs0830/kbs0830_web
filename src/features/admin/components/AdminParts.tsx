import type { ReactNode } from "react";

// 後台的數字格、區塊標題（從 AdminShell 抽出來：client 元件也要用，AdminShell 有 headers()／資料庫，不能被 client 引用）

/** 後台的狀態色（globals.css 的 --ok／--warn／--later，只在後台用） */
export type Tone = "ok" | "warn" | "info" | "muted";
const TONE_TEXT: Record<Tone, string> = {
  ok: "text-(--ok)",
  warn: "text-(--warn)",
  info: "text-(--accent)",
  muted: "text-(--text)",
};
const TONE_BAR: Record<Tone, string> = {
  ok: "before:bg-(--ok)",
  warn: "before:bg-(--warn)",
  info: "before:bg-(--accent)",
  muted: "before:bg-(--border)",
};

/** 後台的數字格：比公開頁的 Tiles 緊湊，左邊一條狀態色。手機 2 欄、桌機 4 欄 */
export function AdminTiles({ items }: { items: { label: string; value: ReactNode; tone?: Tone; sub?: string }[] }) {
  return (
    <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-8">
      {/* 手機 2 欄時單數個的最後一格撐滿一排（總覽 7 格，C6），不留半格空洞 */}
      {items.map(({ label, value, tone = "muted", sub }) => (
        <div
          key={label}
          className={`relative bg-(--surface) rounded-sm pl-4 pr-3 py-3 flex flex-col-reverse overflow-hidden max-sm:last:odd:col-span-2 before:absolute before:left-0 before:inset-y-0 before:w-[3px] ${TONE_BAR[tone]}`}
        >
          <dt className="text-[11px] text-(--muted) tracking-wide">{label}</dt>
          <dd className={`font-mono text-base sm:text-lg leading-tight mb-1 ${TONE_TEXT[tone]}`}>
            {value}
            {sub && <span className="block text-[11px] text-(--muted) mt-0.5">{sub}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** 後台的區塊標題：小、帶數量，不用公開頁那種大的雙語標題 */
export function AdminSection({ title, en, count, children }: { title: string; en?: string; count?: number; children: ReactNode }) {
  return (
    <section className="mb-8">
      <h2 className="flex items-baseline gap-2 mb-2 text-sm text-(--text)">
        {title}
        {en && <span className="font-mono text-[10px] tracking-[0.15em] uppercase text-(--muted)">{en}</span>}
        {count !== undefined && <span className="ml-auto font-mono text-[11px] text-(--muted)">{count}</span>}
      </h2>
      {children}
    </section>
  );
}
