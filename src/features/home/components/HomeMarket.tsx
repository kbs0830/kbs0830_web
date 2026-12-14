import type { Locale } from "@/shared/i18n/config";
import type { MarketMood } from "@/features/home/lib/home-live";
import { twClock } from "@/shared/format";

// 首頁桌機「今日市場氣氛」小卡（2026-12-14 第四批，TODO「首頁每日市場氣氛」）。
// 使用者原話：「我覺得每天首頁可以稍微更新一下台股跟日經還有納斯達克指數 / 就是稍微用一句AI來感受一下今天的市場氣氛 / 不需要什麼專業分析之類的」
// 資料：scripts/market-mood.js 每天寫 data/market-mood.json → /api/home-live。只是畫面（沒有 hooks），中英文在 02 Live 面板裡、日文首頁在 HomeMarketJa 裡用。
// 漲跌紅漲綠跌（台灣慣例，2026-12-14）：▲＋--market-up、▼＋--market-down、平盤 --muted；色票只給漲跌用，不是第二強調色（globals.css）。英文版沒有漢字（指數名、來源都是英文）。

const T = {
  "zh-Hant": {
    title: "今日市場氣氛",
    names: { taiex: "台股加權", nikkei: "日經 225", nasdaq: "那斯達克" },
    ai: "AI 寫的一句話",
    fixed: "依漲跌自動產生",
    asOf: (d: string) => `收盤 ${d}`,
    live: (t: string) => `盤中 ${t}`,
    old: "（上一次的）",
    src: "來源",
    note: "不是投資建議",
    none: "市場資料暫時還沒有",
  },
  en: {
    title: "Market mood today",
    names: { taiex: "TAIEX", nikkei: "Nikkei 225", nasdaq: "Nasdaq" },
    ai: "one line written by AI",
    fixed: "picked from the day's moves",
    asOf: (d: string) => `Close ${d}`,
    live: (t: string) => `Live ${t}`,
    old: " (previous)",
    src: "Source",
    note: "Not investment advice",
    none: "No market data yet",
  },
  ja: {
    title: "今日のマーケット",
    names: { taiex: "台湾加権", nikkei: "日経 225", nasdaq: "ナスダック" },
    ai: "AI が書いた一言",
    fixed: "値動きから選んだ一言",
    asOf: (d: string) => `終値 ${d}`,
    live: (t: string) => `取引中 ${t}`,
    old: "（前回分）",
    src: "出典",
    note: "投資助言ではありません",
    none: "マーケットのデータはまだありません",
  },
} as const;

const nf2 = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const md = (iso: string) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;

export default function HomeMarket({ market, locale }: { market: MarketMood | null | undefined; locale: Locale }) {
  const t = T[locale];
  if (!market) {
    return (
      <div data-home-market className="flex items-center h-full px-5 3xl:px-6 border border-(--border) rounded-sm bg-(--bg)">
        <span className="text-xs font-light text-(--muted)">
          {t.title} · {t.none}
        </span>
      </div>
    );
  }
  // 有指數在盤中就寫「盤中 HH:mm」（最新那筆現價的時間，台灣時間），否則寫收盤日（2026-12-14 起數字是 3 分鐘快取的即時價）
  const openAt = Math.max(0, ...market.indices.filter((i) => i.open && i.at).map((i) => i.at!));
  const dates = [...new Set(market.indices.map((i) => md(i.date)))].join(" / ");
  const asOf = openAt ? t.live(twClock(openAt)) : t.asOf(dates);
  const [q1, q2] = locale === "en" ? ["“", "”"] : ["「", "」"]; // 英文頁不放全形符號
  const sources = [...new Set(market.indices.map((i) => i.source.replace(/ \(.*\)$/, "")))].join(locale === "en" ? ", " : "、");
  return (
    <div data-home-market className="grid grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))] gap-6 items-center h-full px-5 3xl:px-6 border border-(--border) rounded-sm bg-(--bg)">
      <div className="min-w-0">
        {/* 「不是投資建議」放標題旁邊：一定看得到（下面那行窄的時候會被截斷） */}
        <p className="flex items-baseline justify-between gap-3 text-xs font-light text-(--muted) tracking-wide">
          <span className="truncate">{t.title}</span>
          <span className="shrink-0 text-[0.75rem]">{t.note}</span>
        </p>
        <p className="mt-1.5 text-[0.9375rem] 3xl:text-base font-light text-(--text) font-serif truncate" title={market.mood}>
          {market.mood && `${q1}${market.mood}${q2}`}
        </p>
        <p className="mt-1 font-mono text-[0.75rem] text-(--muted) truncate">
          {market.mood ? `${market.moodBy === "ai" ? t.ai : t.fixed} · ` : ""}{asOf} · {t.src} {sources}
        </p>
      </div>
      {market.indices.map((i) => {
        const flat = i.changePct.toFixed(2) === "0.00";
        const up = i.changePct >= 0;
        return (
          <div key={i.id} data-market-index={i.id} className="min-w-0 border-l border-(--border) pl-6">
            <p className="text-xs font-light text-(--muted) truncate">
              {t.names[i.id]}
              {i.stale && t.old}
            </p>
            <p className="mt-1.5 font-mono font-light text-[1.375rem] 3xl:text-2xl leading-none text-(--text) tabular-nums">{nf2.format(i.close)}</p>
            <p className={`mt-1.5 font-mono text-[0.8125rem] tabular-nums ${flat ? "text-(--muted)" : up ? "text-(--market-up)" : "text-(--market-down)"}`}>
              {flat ? "–" : up ? "▲" : "▼"} {Math.abs(i.changePct).toFixed(2)}%
            </p>
          </div>
        );
      })}
    </div>
  );
}
