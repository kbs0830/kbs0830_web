"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { useJson } from "@/shared/client/hooks";
import { twClock } from "@/shared/format";
import type { Locale } from "@/shared/i18n/config";
import type { MarketIndex, MarketMood } from "@/features/home/lib/home-live";

// 首頁第一屏的行情列（2026-12-14，使用者：「哪斯達克那個股票的東西可以在首頁!第一頁!資料要最新的!!!」）。手機、平板、桌機都放，同一個元件同一個位置（按鈕下面）。
// 三欄：名字＋漲跌% ／ 指數 ／ 狀態（盤中 HH:mm 或 收盤 M/D）；最下面一行「不是投資建議」。紅漲綠跌（台灣慣例）：▲＋--market-up、▼＋--market-down、平盤 --muted，只上在符號跟百分比。
// 資料：/api/home-live?part=market（伺服器 3 分鐘快取的 Yahoo Finance 盤中價，market-live.ts）。這裡前景約每 3 分鐘重抓一次、背景分頁不抓（切回來若已過期就立刻補抓一次）；
// 抓不到就留著上一次的（只在記憶體，不存 localStorage——存了的話下次開頁會先看到舊的「盤中」）。
// 不跳版（CLS 0）：整塊固定高，名字、「—」佔位在靜態 HTML 裡，數字進來只換字。這裡不碰 h1（LCP）。
// 點下去捲到「看得到的」那個詳細區：桌機 02 Live（#live，日文是 #market），手機是作品區後面的氣氛句（#market-line）
const T = {
  "zh-Hant": { label: "即時行情", names: { taiex: "台股", nikkei: "日經", nasdaq: "那斯達克" }, live: "盤中", close: "收盤", note: "不是投資建議" },
  en: { label: "Live market", names: { taiex: "TAIEX", nikkei: "Nikkei", nasdaq: "Nasdaq" }, live: "Live", close: "Close", note: "Not investment advice" },
  ja: { label: "リアルタイム相場", names: { taiex: "台湾", nikkei: "日経", nasdaq: "ナスダック" }, live: "取引中", close: "終値", note: "投資助言ではありません" },
} as const;
const IDS = ["taiex", "nikkei", "nasdaq"] as const;
const REFRESH_MS = 180_000;
const nf2 = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const md = (iso: string) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;

type Res = { at: number; market: MarketMood | null };
const isRes = (x: unknown): x is Res => typeof x === "object" && x !== null && typeof (x as Res).at === "number" && "market" in x;

function useMarket(lang: string): MarketMood | null {
  const [round, setRound] = useState(0);
  useEffect(() => {
    let last = Date.now();
    const tick = () => {
      if (document.hidden) return;
      last = Date.now();
      setRound((n) => n + 1);
    };
    const id = setInterval(tick, REFRESH_MS);
    const onVisible = () => {
      if (!document.hidden && Date.now() - last >= REFRESH_MS) tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
  const fresh = useJson<Res>(`/api/home-live?lang=${lang}&part=market&n=${round}`, undefined, isRes);
  const next = fresh && fresh !== "error" ? fresh.market : null;
  const [kept, setKept] = useState<MarketMood | null>(null);
  // 抓到新的就記下來（render 中更新 state 的官方寫法）；這一輪抓不到就用上一次的
  if (next && next !== kept) setKept(next);
  return next ?? kept;
}

function scrollToDetail(e: React.MouseEvent) {
  const target = ["#live", "#market", "#market-line"].map((s) => document.querySelector<HTMLElement>(s)).find((el) => el && el.offsetParent !== null);
  if (!target) return; // 找不到就維持原本的錨點（#market-line）
  e.preventDefault();
  target.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
}

function stateText(i: MarketIndex, t: (typeof T)[Locale]): string {
  return i.open && i.at ? `${t.live} ${twClock(i.at)}` : `${t.close} ${md(i.date)}`;
}

export default function HeroMarketBar({ locale, style }: { locale: Locale; style?: CSSProperties }) {
  const t = T[locale];
  const m = useMarket(locale === "en" ? "en" : locale === "ja" ? "ja" : "zh");
  return (
    <a
      href="#market-line"
      onClick={scrollToDetail}
      data-hero-market
      data-track="hero-market"
      className="enter-up group block w-fit max-w-full mt-6 lg:mt-9 3xl:mt-12 pt-3 3xl:pt-4 xl:w-full xl:max-w-[28rem] 3xl:max-w-[36rem] xl:mt-10 3xl:mt-12 xl:px-7 3xl:px-10 border-t border-(--border) text-(--muted) hover:text-(--text) transition-colors"
      style={style}
    >
      {/* 固定高：3 行（名字＋漲跌／指數／狀態）＋聲明，沒資料時也一樣高 */}
      <span className="grid grid-cols-3 gap-x-3 lg:gap-x-10 xl:gap-x-5 3xl:gap-x-8 h-[3.75rem] 3xl:h-[5.5rem] content-start">
        {IDS.map((id) => {
          const i = m?.indices.find((x) => x.id === id);
          const flat = i ? i.changePct.toFixed(2) === "0.00" : true;
          const up = (i?.changePct ?? 0) >= 0;
          return (
            <span key={id} data-market-index={id} className="min-w-0 whitespace-nowrap">
              <span className="block text-[0.75rem] 3xl:text-base leading-4 3xl:leading-6 font-light">
                {t.names[id]}
                {i && (
                  <span className={`ml-1 font-mono text-[0.6875rem] lg:text-xs 3xl:text-base tabular-nums ${flat ? "" : up ? "text-(--market-up)" : "text-(--market-down)"}`}>
                    <span aria-hidden className="text-[0.5625rem] mr-px align-[0.05em]">
                      {flat ? "–" : up ? "▲" : "▼"}
                    </span>
                    <span className="sr-only">{flat ? "" : up ? "+" : "−"}</span>
                    {Math.abs(i.changePct).toFixed(2)}%
                  </span>
                )}
              </span>
              <span className="block mt-0.5 font-mono font-light text-[0.9375rem] lg:text-lg xl:text-base 3xl:text-[1.5rem] leading-6 3xl:leading-10 tabular-nums text-(--text)">{i ? nf2.format(i.close) : "—"}</span>
              <span className="block text-[0.6875rem] 3xl:text-sm leading-4 3xl:leading-6 font-mono tabular-nums">{i ? stateText(i, t) : "—"}</span>
            </span>
          );
        })}
      </span>
      <span className="block text-[0.6875rem] 3xl:text-sm leading-4 3xl:leading-6 font-light tracking-wide">{t.note}</span>
    </a>
  );
}
