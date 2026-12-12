"use client";

import { useState } from "react";
import { BanknoteIcon, BankIcon } from "@/shared/ui/icons";
import { useSearchParams } from "next/navigation";
import { replaceQuery } from "@/shared/client/tab-params";
import JpyQuickTable from "@/features/jpy/components/JpyQuickTable";
import JpyHeadline from "@/features/jpy/components/JpyHeadline";
import { Trend, usableJpyRate } from "@/features/jpy/components/JpyRateLive";
import { useJson } from "@/shared/client/hooks";
import { LiveError } from "@/shared/ui/WidgetBoundary";
import { isJpyRate } from "@/features/jpy/lib/jpy-rate-guard";
import type { JpyRate } from "@/features/jpy/lib/jpy-rate";
import { twDateTime as md } from "@/shared/format";
import type { Locale } from "@/shared/i18n/config";
import { bankEn } from "@/shared/registry/tool-en-b";
import { bankJa } from "@/shared/registry/tool-ja";

// 日幣換匯比價（TODO J1，2026-11-24）：/api/jpy-rate 的台銀、玉山牌價（10 分鐘更新）＋Yahoo 近 90 天市場價。
// 算的都在瀏覽器：輸入的台幣金額只放在網址（?twd=），可以直接分享，不會送到伺服器。


const yen = (n: number) => `¥${Math.floor(n).toLocaleString("en-US")}`;
const rate4 = (n: number | null) => (n == null ? "–" : n.toFixed(4));
const DEFAULT_TWD = "30000";

/** initial：伺服器先抓好的牌價（JpyExchangeFirst，2026-12-04）；沒有就水合後自己抓 /api/jpy-rate */
export default function JpyExchange({ locale = "zh-Hant", initial }: { locale?: Locale; initial?: JpyRate }) {
  const en = locale === "en";
  const ja = locale === "ja";
  const params = useSearchParams();
  const [twd, setTwd] = useState(() => params.get("twd")?.replace(/[^\d]/g, "") || DEFAULT_TWD);
  // 排序切換（2026-12-02）：預設換到最多的在前，也能反過來看最少的
  const [asc, setAsc] = useState(false);
  const [tries, setTries] = useState(0);
  const fetched = usableJpyRate(useJson<JpyRate>(tries ? `/api/jpy-rate?r=${tries}` : "/api/jpy-rate", tries ? undefined : initial, isJpyRate));
  // 重抓失敗但伺服器先給的牌價還在：沿用它、標「資料可能不是最新」，不要整塊消失（2026-12-06）
  const fallback = fetched === "error" ? usableJpyRate(initial ?? null) : null;
  const data = fallback && fallback !== "error" ? fallback : fetched;
  const stale = fetched === "error" && data !== "error";
  const retry = () => setTries((n) => n + 1);

  const onChange = (v: string) => {
    const clean = v.replace(/[^\d]/g, "").slice(0, 9);
    setTwd(clean);
    replaceQuery(clean ? `?twd=${clean}` : "");
  };

  if (data === "error") {
    return (
      <LiveError
        onRetry={retry}
        message={ja ? "銀行のレートを取得できませんでした（各行のサイトが応答していません）。しばらくしてからもう一度お試しください。" : en ? "Bank rates are unavailable right now (the banks' sites are not responding). Please try again later." : "銀行牌價暫時讀不到（銀行網站沒有回應），晚點再試。"}
      />
    );
  }

  const amount = Number(twd);
  const banks = (data?.banks ?? []).filter((b) => b.cashSell != null || b.spotSell != null || b.unavailable);
  // 家數從資料衍生：最多＝伺服器列出的家數，有資料＝抓得到牌價的（含上次成功的舊值）。不寫死 5
  const withData = banks.filter((b) => !b.unavailable).length;
  // 換現鈔拿到最多的排最上面（沒有現鈔牌價的銀行排後面，照即期排）
  const rows = banks
    .map((b) => ({
      ...b,
      cash: b.cashSell && amount > 0 ? amount / b.cashSell : null,
      spot: b.spotSell && amount > 0 ? amount / b.spotSell : null,
    }))
    .toSorted((a, b) => (b.cash ?? -1) - (a.cash ?? -1) || (b.spot ?? -1) - (a.spot ?? -1));
  if (asc) rows.reverse();
  // 抓不到的銀行永遠排最後（不管升冪降冪）
  rows.sort((a, b) => Number(!!a.unavailable) - Number(!!b.unavailable));
  const bestCash = Math.max(0, ...rows.map((r) => r.cash ?? 0));
  const bestSpot = Math.max(0, ...rows.map((r) => r.spot ?? 0));

  return (
    // 牌價還沒到的時候佔的高度跟頁面的 Suspense 佔位（tools/jpy/page.tsx）一樣、也跟載入後差不多（2026-12-01 量：桌機 743px、手機 684px）。
    // 原本固定 min-h-[480px]：水合後先縮成 480、牌價到了再長回 743，下面的說明在 1080 高的螢幕上跳上來又被推下去（CLS 0.023）。
    // 只在載入中給：牌價到了之後高度交給內容，不留空白
    // 牌價還沒到的時候佔的高度＝載入後的實際高度（2026-12-07 重排後量：390px 1717、768px 1561、1440px 1116）；只在載入中給，牌價到了之後高度交給內容
    <div className={data === null ? "min-h-[1717px] sm:min-h-[1561px] lg:min-h-[1116px]" : undefined} aria-busy={data === null}>
      {stale && <LiveError stale onRetry={retry} className="mb-6" />}
      {data && <JpyHeadline banks={data.banks} trend={data.trend} locale={locale} />}
      {data === null && <div aria-hidden className="mb-10 h-[170px] sm:h-[130px]" />}
      {/* 2026-12-07（U2、U7）：結論句 → 輸入台幣＋銀行比價 → 常用金額對照表＋走勢。手機單欄照這個順序（輸入框原本在 9 列對照表下面，要滑 1,556px）；
          lg 以上雙欄：左＝輸入＋比價、右＝對照表＋走勢，第一屏同時看到。 */}
      <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-14">
      <div className="min-w-0">
      <label className="flex flex-col gap-2 text-[11px] text-(--muted) font-mono tracking-wide">
        {ja ? "両替したい台湾ドル · TWD" : en ? "NT$ to exchange · TWD" : "要換的台幣 · TWD"}
        <input
          inputMode="numeric"
          value={twd}
          onChange={(e) => onChange(e.target.value)}
          className="w-48 min-h-12 bg-transparent border border-(--field-border) rounded-sm px-3 py-2 text-lg text-(--text) font-mono focus:outline-hidden focus:border-(--accent)"
        />
      </label>

      <div className="mt-6 flex flex-wrap items-center gap-2" role="group" aria-label={ja ? "並び順" : en ? "Sort order" : "排序"}>
        {([false, true] as const).map((a) => (
          <button
            key={String(a)}
            type="button"
            aria-pressed={asc === a}
            onClick={() => setAsc(a)}
            className={`px-3 min-h-11 text-xs font-mono border transition-colors ${asc === a ? "border-(--accent) text-(--accent)" : "border-(--border) text-(--muted) hover:text-(--accent)"}`}
          >
            {a ? (ja ? "少ない順 ↑" : en ? "Least yen first ↑" : "換到最少 ↑") : ja ? "多い順 ↓" : en ? "Most yen first ↓" : "換到最多 ↓"}
          </button>
        ))}
      </div>
      <div className="overflow-x-auto mt-2">
        <table className="w-full text-sm font-light">
          <thead>
            <tr className="text-[11px] text-(--muted) font-mono tracking-wide text-left border-b border-(--border)">
              <th className="py-2 font-normal">{ja ? "銀行" : en ? "Bank" : "銀行"}</th>
              <th className="py-2 pl-4 font-normal text-right"><BanknoteIcon size={14} className="inline-block align-[-2px] mr-1" />{ja ? "現金（窓口）" : en ? "Cash (at the counter)" : "換現鈔（櫃台）"}</th>
              <th className="py-2 pl-4 font-normal text-right"><BankIcon size={14} className="inline-block align-[-2px] mr-1" />{ja ? "外貨口座（即期）" : en ? "Foreign-currency account (spot)" : "換到外幣帳戶（即期）"}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-(--border)">
            {data === null ? (
              <tr>
                <td colSpan={3} className="py-3 text-(--muted)">
                  {ja ? "読み込み中…" : en ? "Loading…" : "讀取中…"}
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id}>
                  <td className="py-3 whitespace-nowrap text-(--text)">
                    {/* 「華南銀行（只有即期）」：手機上括號那段自己一行、小字（2026-11-30 A21s 截圖：被斷成「只有即／期）」）；桌機照舊同一行 */}
                    {ja ? bankJa(r.name).name : en ? bankEn(r.name).name : r.name.split("（")[0]}
                    {ja
                      ? bankJa(r.name).note && <span className="block sm:inline text-[11px] sm:text-[length:inherit] text-(--muted) sm:text-(--text)">（{bankJa(r.name).note}）</span>
                      : en
                      ? bankEn(r.name).note && <span className="block sm:inline text-[11px] sm:text-[length:inherit] text-(--muted) sm:text-(--text)"> ({bankEn(r.name).note})</span>
                      : r.name.includes("（") && <span className="block sm:inline text-[11px] sm:text-[length:inherit] text-(--muted) sm:text-(--text)">（{r.name.split("（")[1]}</span>}
                    {r.stale && <span className="ml-2 block sm:inline text-[11px] text-(--muted) font-mono">{unavailableText(r.unavailable ? 0 : r.at, locale)}</span>}
                  </td>
                  {r.unavailable ? (
                    <td colSpan={2} className="py-3 pl-4 text-right text-(--muted) font-mono">–</td>
                  ) : (
                    <>
                      <Cell value={r.cash} best={bestCash} rate={r.cashSell} locale={locale} />
                      <Cell value={r.spot} best={bestSpot} rate={r.spotSell} locale={locale} />
                    </>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {data && banks.length > 0 && (
        <p className="mt-3 text-xs text-(--muted) font-light" data-testid="jpy-bank-count">
          {ja ? `最大${banks.length}行（現在データがあるのは${withData}行）` : en ? `Up to ${banks.length} banks (${withData} with data right now)` : `最多 ${banks.length} 家（目前 ${withData} 家有資料）`}
        </p>
      )}

      </div>
      <div className="mt-12 min-w-0 lg:mt-0">
        {data && data.banks.length > 0 && <JpyQuickTable banks={data.banks} locale={locale} />}
        {/* 對照表在牌價到了才出現：載入中先佔高度，下面不會被推（CLS）。高度＝量到的實際值 */}
        {data === null && <div aria-hidden className="h-[667px] sm:h-[591px] lg:h-[781px]" />}
        {data && data.trend.length > 1 && <Trend points={data.trend} locale={locale} />}
      </div>
      </div>
    </div>
  );
}

/** 抓不到的標示：有上次成功的時間就帶 MM/DD hh:mm（台灣時間），沒有就只說暫時抓不到 */
export function unavailableText(at: number, locale: Locale): string {
  const t = at > 0 ? md(at) : null;
  if (locale === "ja") return t ? `（一時的に取得できません・前回成功 ${t} 台湾時間）` : "（一時的に取得できません）";
  if (locale === "en") return t ? `(temporarily unavailable; last OK ${t}, Taipei time)` : "(temporarily unavailable)";
  return t ? `（暫時抓不到，上次成功 ${t}）` : "（暫時抓不到）";
}

function Cell({ value, best, rate, locale }: { value: number | null; best: number; rate: number | null; locale: Locale }) {
  const en = locale === "en";
  const ja = locale === "ja";
  if (value == null) return <td className="py-3 pl-4 text-right text-(--muted) font-mono"><span aria-hidden>–</span><span className="sr-only">{ja ? "レートなし" : en ? "No rate" : "沒有牌價"}</span></td>;
  const isBest = Math.floor(value) === Math.floor(best);
  return (
    <td className="py-3 pl-4 text-right">
      <span className={`font-mono ${isBest ? "text-(--accent)" : "text-(--text)"}`}>{yen(value)}</span>
      {/* 2026-12-07（U1）：手機兩欄各 ~160px，「少 ¥206 · 牌價 0.2090」兩段黏在隔壁欄的小字上：手機斷成兩行（差額一行、牌價一行），桌機照舊同一行用 · 隔開 */}
      <span className="block text-xs text-(--muted) font-mono">
        <span className="block sm:inline">{ja ? (isBest ? "最も多い" : `${yen(best - value)} 少ない`) : en ? (isBest ? "Most" : `${yen(best - value)} less`) : isBest ? "最多" : `少 ${yen(best - value)}`}</span>
        <span aria-hidden className="hidden sm:inline"> · </span>
        <span className="block sm:inline">{ja ? "レート" : en ? "rate" : "牌價"} {rate4(rate)}</span>
      </span>
    </td>
  );
}
