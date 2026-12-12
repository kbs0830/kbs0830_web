import type { Locale } from "@/shared/i18n/config";

// 航班表的時間圖例（2026-12-13，Meta AI 第二版 P0-12／P1-16）：/tools/taiwan-fukuoka 跟 /airports/khh 共用同一套用詞。
// 語意（airport-board.ts 的 changed）：看板上的預計／實際時間跟表定不同時，表定時間劃線、旁邊多一個時間；一樣就只有一個、不劃線。
// 放在第一個航班表的上方，不要放頁尾（訪客讀表時才需要）。

const TEXT: Record<Locale, { lead: string; body: string }> = {
  "zh-Hant": { lead: "時間怎麼看", body: "劃線的是原本的表定時間，旁邊沒劃線的是預計或實際時間（延誤時用警示色）；只有一個時間，就是照表定。" },
  en: { lead: "Reading the times", body: "The struck-through time is the original schedule; the plain one beside it is the estimated or actual time (in the warning colour when delayed). A single time means on schedule." },
  ja: { lead: "時刻の見方", body: "取り消し線は当初の予定時刻、横の線なしは予想または実際の時刻です（遅延は警告色）。時刻が1つだけなら予定どおりです。" },
};

export default function TimeLegend({ locale, className = "mb-5" }: { locale: Locale; className?: string }) {
  const t = TEXT[locale];
  return (
    <p className={`text-xs leading-relaxed text-(--muted) font-light ${className}`}>
      <span className="font-mono tracking-wide">{t.lead}</span>
      <span aria-hidden className="mx-2 font-mono">
        <span className="line-through decoration-(--border)">10:20</span> <span className="text-(--warn)">10:45</span>
      </span>
      {t.body}
    </p>
  );
}

/** 兩欄航班列（4.25rem 的時間欄＋其餘）的欄名；跟 KhhFlightSearch、SoonTable 的 grid 同一個欄寬 */
export function FlightColHead({ en }: { en: boolean }) {
  return (
    <div aria-hidden className="grid grid-cols-[4.25rem_1fr] gap-x-3 pb-2 text-[11px] text-(--muted) font-mono tracking-wide border-b border-(--border)">
      <span>{en ? "Time" : "時間"}</span>
      <span>{en ? "Flight · destination · status" : "班號・航點・狀態"}</span>
    </div>
  );
}
