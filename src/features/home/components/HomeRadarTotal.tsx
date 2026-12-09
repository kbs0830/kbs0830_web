// 首頁手機旗艦（自家雷達）卡片下緣的數字（2026-12-08 晚上，使用者在 A21s 看完：
// 「製作物 Portfolio 下面不要寫解碼數，你就寫總共收到幾架」）。原本是「調整增益後 41 分鐘的解碼數 0 則 → 6,663 則」。
//   從 11 月 21 日開始，總共收到
//   2,859 架次
// 2026-12-09 使用者：「永不歸零」＋桌機作品列也改成架次 → 數字是永不歸零的累計（不再是 120 天滑動加總，見 scripts/lib/radar.js totals()），
// 有兩種排法：variant="card"（手機旗艦卡下緣，上面那樣兩行）、variant="row"（桌機作品列的那一行成果，一行字：「從 11 月 21 日開始，總共收到 2,906 架次」）。
// Server Component。資料在 features/radar/lib/radar-api.ts 的 radarTotal()（只有架次總數、起算日；沒有位置、涵蓋範圍）。
//
// 首頁要維持 ○ 靜態：跟 HeroEvidence 一樣用 "use cache"＋cacheLife("minutes")（預渲染進靜態頁、背景每分鐘重新產生），
// 不用 await connection()（會讓首頁變 ◐、整頁 RSC 送兩次，HTML +40%，理由見 HeroEvidence 開頭）。
// 讀不到（測試站沒有 radar.json）回 null 走「沒有資料」的說明文字，不丟例外：丟例外的話 next build 預渲染會失敗；
// null 最多被快取 1 分鐘。讀得到檔但還沒有累計欄位時 radarTotal() 退回 120 天加總，不會顯示 0。
// 不跳版（CLS 0）：外框固定高度（min-h），Suspense 的 fallback、有數字、沒資料三種狀態一樣高；數字長短不換行（whitespace-nowrap）。
import { Suspense } from "react";
import { cacheLife } from "next/cache";
import { radarTotal } from "@/features/radar/lib/radar-api";
import { nf, twStamp } from "@/shared/format";
import type { Locale } from "@/shared/i18n/config";

type Total = { unique: number; from: string } | null;

// 起算日：今年就只寫月日，跨年之後才加年（twStamp 是台灣時間 "YYYY-MM-DD HH:mm"）
function fromText(from: string, now: number, locale: Locale) {
  const y = Number(from.slice(0, 4));
  const m = Number(from.slice(5, 7));
  const d = Number(from.slice(8, 10));
  const sameYear = twStamp(now).slice(0, 4) === from.slice(0, 4);
  if (locale === "en") {
    const md = `${new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" }).format(Date.UTC(y, m - 1, d))} ${d}`;
    return sameYear ? md : `${md}, ${y}`;
  }
  if (locale === "ja") return `${sameYear ? "" : `${y}年`}${m}月${d}日`;
  return `${sameYear ? "" : `${y} 年 `}${m} 月 ${d} 日`;
}

const WORDS: Record<Locale, { label: (from: string) => string; unit: string; pending: string; none: string }> = {
  // 「架次」：每天不重複的架數加總，同一架隔天再來算兩次（跟 /radar「累計 N 架次」同一個詞）
  "zh-Hant": { label: (f) => `從 ${f}開始，總共收到`, unit: "架次", pending: "總共收到", none: "自己架的接收器，每天記錄收到幾架飛機" },
  // 英日文案照 Gemini 第一輪（12/08）：received 像在講訊號、aircraft-days 像報表術語 → tracked／sightings；
  // 日文「受信機数」會被讀成「受信機（接收器）的數量」、「機（延べ）」括號放單位後不自然 → 「延べ受信数」＋「機」
  en: { label: (f) => `Aircraft tracked since ${f}`, unit: "sightings", pending: "Aircraft tracked", none: "A home-built receiver that logs every aircraft it hears" },
  ja: { label: (f) => `${f}からの延べ受信数`, unit: "機", pending: "延べ受信数", none: "自作の受信機で、毎日受信した機数を記録" },
};

/** 桌機作品列的一行成果（跟 WorkItem.highlight 同樣的樣式與行高，line-clamp-1 在外面那層 span）。total：undefined＝串流中、null＝沒有資料 */
function RowBody({ locale, total, now }: { locale: Locale; total: Total | undefined; now: number }) {
  const w = WORDS[locale];
  if (total === null) return <>{w.none}</>;
  // 串流中的 fallback：標題先出來、數字用破折號，高度跟有數字時一樣（一行）
  const label = total ? w.label(fromText(total.from, now, locale)) : w.pending;
  const sep = locale === "en" ? ": " : " "; // 中：「…總共收到 2,906 架次」、英：「…since Nov 21: 2,906 sightings」、日：「…延べ受信数 2,906機」
  const unit = locale === "ja" ? w.unit : ` ${w.unit}`;
  return (
    <>
      {label}
      {sep}
      <span data-radar-total={total ? total.unique : undefined}>{total ? nf.format(total.unique) : "—"}</span>
      {unit}
    </>
  );
}

/** total：undefined＝串流中（fallback）、null＝沒有雷達資料 */
function Body({ locale, total, now }: { locale: Locale; total: Total | undefined; now: number }) {
  const w = WORDS[locale];
  if (total === null) return <p className="text-xs font-light text-(--muted) leading-relaxed">{w.none}</p>;
  return (
    <>
      <p className="text-xs font-light text-(--muted)">{total ? w.label(fromText(total.from, now, locale)) : w.pending}</p>
      <p className="mt-1 font-mono font-light tracking-tight whitespace-nowrap" data-radar-total={total ? total.unique : undefined}>
        <span className="text-2xl text-(--accent)">{total ? nf.format(total.unique) : "—"}</span>
        <span className="ml-2 text-sm text-(--muted)">{w.unit}</span>
      </p>
    </>
  );
}

// 要在 "use cache" 裡呼叫（Date.now 在快取範圍內才合法）
function load(): { total: Total; now: number } {
  try {
    return { total: radarTotal(), now: Date.now() };
  } catch {
    return { total: null, now: Date.now() };
  }
}

async function Cached({ locale }: { locale: Locale }) {
  "use cache";
  cacheLife("minutes");
  const { total, now } = load();
  return <Body locale={locale} total={total} now={now} />;
}

async function CachedRow({ locale }: { locale: Locale }) {
  "use cache";
  cacheLife("minutes");
  const { total, now } = load();
  return <RowBody locale={locale} total={total} now={now} />;
}

export default function HomeRadarTotal({ locale, variant = "card" }: { locale: Locale; variant?: "card" | "row" }) {
  if (variant === "row")
    return (
      <Suspense fallback={<RowBody locale={locale} total={undefined} now={0} />}>
        <CachedRow locale={locale} />
      </Suspense>
    );
  return (
    // 內容高 52px＝小字一行 16＋間距 4＋數字一行 32（再加上內距 12、細線 1）
    <div className="mt-3 pt-3 border-t border-(--border) min-h-[calc(52px+0.75rem+1px)]">
      <Suspense fallback={<Body locale={locale} total={undefined} now={0} />}>
        <Cached locale={locale} />
      </Suspense>
    </div>
  );
}
