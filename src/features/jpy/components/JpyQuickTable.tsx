"use client";

import { useState } from "react";
import CopyText from "@/shared/tool-kit/CopyText";
import type { JpyRate } from "@/features/jpy/lib/jpy-rate";
import { twClock } from "@/shared/format";
import type { Locale } from "@/shared/i18n/config";
import { bankEn } from "@/shared/registry/tool-en-b";
import { bankJa } from "@/shared/registry/tool-ja";

// 常用金額對照表（2026-12-02）：接「1000 日幣 台幣」「日幣 5000 等於多少台幣」這類搜尋。
// 用的是頁面現有的銀行賣出牌價（你拿台幣向銀行買日幣的價格），預設選「這種牌價最便宜」那家；可以改家、改現鈔／即期、切方向。
// 手機一欄清單、數字大、每列一顆 44px 的複製。全部在瀏覽器算。
export const QUICK_AMOUNTS = [100, 500, 1000, 3000, 5000, 10000, 30000, 50000, 100000];
// 2026-12-07（U2）：手機（lg 以下單欄）預設只列最常查的 5 個，其餘按「顯示全部 9 個」才展開；lg 以上雙欄放得下，全部列出。
const MAIN_AMOUNTS = new Set([1000, 3000, 5000, 10000, 50000]);

type Bank = JpyRate["banks"][number];
type Kind = "cash" | "spot";
type Dir = "jpy2twd" | "twd2jpy";

const T = {
  "zh-Hant": {
    title: "常用金額對照表", showAll: (n: number) => `顯示全部 ${n} 個金額`, showLess: "只看常用 5 個", jpy2twd: "日幣 → 台幣", twd2jpy: "台幣 → 日幣", bank: "銀行", cash: "現鈔（櫃台）", spot: "即期（帳戶）", copy: "複製", copyAria: (v: string) => `複製 ${v}`,
    note: (bank: string, kind: string, rate: string, at: string) => `用的是「${bank}」的${kind}賣出牌價 ${rate}（你拿台幣向銀行買日幣的價格），台灣時間 ${at} 更新；不含銀行手續費。實際以銀行當下為準。`,
    kindName: { cash: "現鈔", spot: "即期" }, none: "這種牌價目前沒有銀行有資料。", unavailable: "暫時抓不到",
  },
  en: {
    title: "Quick amounts", showAll: (n: number) => `Show all ${n} amounts`, showLess: "Show the 5 common ones", jpy2twd: "Yen → NT$", twd2jpy: "NT$ → Yen", bank: "Bank", cash: "Cash (counter)", spot: "Spot (account)", copy: "Copy", copyAria: (v: string) => `Copy ${v}`,
    note: (bank: string, kind: string, rate: string, at: string) => `Uses ${bank}'s ${kind} selling rate of ${rate} (the price at which you buy yen with NT$), updated ${at} Taipei time; bank fees not included. The bank's actual rate at that moment applies.`,
    kindName: { cash: "cash", spot: "spot" }, none: "No bank has this rate type right now.", unavailable: "temporarily unavailable",
  },
  ja: {
    title: "よく使う金額の早見表", showAll: (n: number) => `${n}個すべて表示`, showLess: "よく使う5つだけ", jpy2twd: "円 → 台湾ドル", twd2jpy: "台湾ドル → 円", bank: "銀行", cash: "現金（窓口）", spot: "即期（口座）", copy: "コピー", copyAria: (v: string) => `${v} をコピー`,
    note: (bank: string, kind: string, rate: string, at: string) => `${bank}の${kind}売りレート ${rate}（台湾ドルで銀行から円を買うときのレート）を使用、台湾時間 ${at} 更新。銀行の手数料は含みません。実際のレートはその時点の銀行の掲示が優先されます。`,
    kindName: { cash: "現金", spot: "即期" }, none: "現在、このレートを出している銀行がありません。", unavailable: "一時的に取得できません",
  },
} as const;

const sell = (b: Bank, k: Kind) => (k === "cash" ? b.cashSell : b.spotSell);
const fmt = (n: number) => (n < 100 ? n.toFixed(1) : Math.round(n).toLocaleString("en-US"));
const bankName = (b: Bank, locale: Locale) => (locale === "ja" ? bankJa(b.name).name : locale === "en" ? bankEn(b.name).name : b.name.split("（")[0]);

export default function JpyQuickTable({ banks, locale = "zh-Hant" }: { banks: Bank[]; locale?: Locale }) {
  const t = T[locale];
  const [dir, setDir] = useState<Dir>("jpy2twd");
  const [kind, setKind] = useState<Kind>("cash");
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [all, setAll] = useState(false);

  const usable = banks.filter((b) => sell(b, kind) != null);
  // 這種牌價抓不到的銀行：下拉仍可選、排最後，選了只說暫時抓不到（不憑空消失）
  const missing = banks.filter((b) => b.unavailable);
  const pickedMissing = missing.find((b) => b.id === pickedId);
  // 預設＝這種牌價最便宜的那家；使用者選的那家這種牌價沒資料就退回最便宜
  const cheapest = usable.toSorted((a, b) => sell(a, kind)! - sell(b, kind)!)[0];
  const bank = usable.find((b) => b.id === pickedId) ?? cheapest;
  const rate = bank ? sell(bank, kind) : null;

  const seg = (on: boolean) => `min-h-11 px-4 text-base sm:text-sm border transition-colors ${on ? "border-(--accent) text-(--accent)" : "border-(--border) text-(--muted) hover:text-(--accent)"}`;

  return (
    <section aria-labelledby="jpy-quick-title">
      <h2 id="jpy-quick-title" className="text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">
        {t.title}
      </h2>

      <div className="mt-4 flex flex-wrap gap-x-6 gap-y-3">
        <div className="flex" role="group" aria-label={`${t.jpy2twd} / ${t.twd2jpy}`}>
          <button type="button" aria-pressed={dir === "jpy2twd"} className={`${seg(dir === "jpy2twd")} rounded-l-sm`} onClick={() => setDir("jpy2twd")}>
            {t.jpy2twd}
          </button>
          <button type="button" aria-pressed={dir === "twd2jpy"} className={`${seg(dir === "twd2jpy")} rounded-r-sm -ml-px`} onClick={() => setDir("twd2jpy")}>
            {t.twd2jpy}
          </button>
        </div>
        <div className="flex" role="group" aria-label={`${t.cash} / ${t.spot}`}>
          <button type="button" aria-pressed={kind === "cash"} className={`${seg(kind === "cash")} rounded-l-sm`} onClick={() => setKind("cash")}>
            {t.cash}
          </button>
          <button type="button" aria-pressed={kind === "spot"} className={`${seg(kind === "spot")} rounded-r-sm -ml-px`} onClick={() => setKind("spot")}>
            {t.spot}
          </button>
        </div>
      </div>

      {(bank && rate) || pickedMissing ? (
        <>
          <label className="mt-4 flex flex-col gap-2 text-xs text-(--muted) font-mono tracking-wide sm:max-w-xs">
            {t.bank}
            <select value={(pickedMissing ?? bank!).id} onChange={(e) => setPickedId(e.target.value)} className="min-h-12 w-full bg-transparent border border-(--field-border) rounded-sm px-3 py-2 text-base text-(--text) font-sans focus:outline-hidden focus:border-(--accent)">
              {usable.map((b) => (
                <option key={b.id} value={b.id}>
                  {bankName(b, locale)} · {sell(b, kind)!.toFixed(4)}
                </option>
              ))}
              {missing.map((b) => (
                <option key={b.id} value={b.id}>
                  {bankName(b, locale)} · {t.unavailable}
                </option>
              ))}
            </select>
          </label>

          {pickedMissing || !bank || !rate ? (
            <p className="mt-4 text-sm text-(--muted) font-light">{t.unavailable}</p>
          ) : (
          <>
          <ul className="mt-4 divide-y divide-(--border) border-y border-(--border)">
            {QUICK_AMOUNTS.map((n) => {
              const from = dir === "jpy2twd" ? `¥${n.toLocaleString("en-US")}` : `NT$${n.toLocaleString("en-US")}`;
              const out = dir === "jpy2twd" ? n * rate : n / rate;
              const outText = dir === "jpy2twd" ? `NT$${fmt(out)}` : `¥${Math.floor(out).toLocaleString("en-US")}`;
              const plain = dir === "jpy2twd" ? (out < 100 ? out.toFixed(1) : String(Math.round(out))) : String(Math.floor(out));
              return (
                <li key={n} className={`items-center gap-3 py-2 ${MAIN_AMOUNTS.has(n) || all ? "flex" : "hidden lg:flex"}`}>
                  <span className="w-28 shrink-0 text-base text-(--muted) font-mono sm:w-36">{from}</span>
                  <span aria-hidden className="text-(--muted)">=</span>
                  <span className="min-w-0 flex-1 text-xl sm:text-2xl font-light text-(--text) font-mono tabular-nums">{outText}</span>
                  <CopyText text={plain} locale={locale} label={t.copy} ariaLabel={t.copyAria(outText)} className="shrink-0 min-w-11" />
                </li>
              );
            })}
          </ul>
          <button
            type="button"
            aria-expanded={all}
            onClick={() => setAll((v) => !v)}
            className="mt-2 min-h-11 w-full border border-(--border) rounded-sm text-sm text-(--muted) font-mono hover:text-(--accent) hover:border-(--accent) transition-colors lg:hidden"
          >
            {all ? t.showLess : t.showAll(QUICK_AMOUNTS.length)}
          </button>
          <p className="mt-3 text-xs text-(--muted) font-light leading-relaxed">{t.note(bankName(bank, locale), t.kindName[kind], rate.toFixed(4), twClock(bank.at))}</p>
          </>
          )}
        </>
      ) : (
        <p className="mt-4 text-sm text-(--muted) font-light">{t.none}</p>
      )}
    </section>
  );
}
