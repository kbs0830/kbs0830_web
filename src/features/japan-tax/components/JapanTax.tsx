"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useJson } from "@/shared/client/hooks";
import { LiveError } from "@/shared/ui/WidgetBoundary";
import { isJpyRate } from "@/features/jpy/lib/jpy-rate-guard";
import type { JpyRate } from "@/features/jpy/lib/jpy-rate";
import { splitTax, type TaxMode, type TaxRate } from "@/features/japan-tax/lib/japan-tax";
import type { Locale } from "@/shared/i18n/config";
import { ownParams, replaceQuery } from "@/shared/client/tab-params";
import { setDraft } from "@/features/japan-tax/lib/shared-draft";
import RateStamp from "@/features/japan-tax/components/RateStamp";

// 日本消費稅換算（TODO J6，2026-11-24）。全部在瀏覽器算；台幣換算用 /api/jpy-rate 最低的現金賣出（讀不到就不顯示台幣）。
// 稅額的小數一律無條件捨去（日本店家最常見的做法，實際看店家）。

// splitTax 在 features/japan-tax/lib/japan-tax.ts（2026-11-30 搬出去，跟日本退稅試算共用）

const yen = (n: number) => `¥${n.toLocaleString("en-US")}`;
const QUICK = [500, 1000, 3000, 5000, 10000, 30000] as const;
const pick = <T extends string | number>(v: string | null, ok: readonly T[], d: T): T => (ok.find((x) => String(x) === v) ?? d);

export default function JapanTax({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const ja = locale === "ja";
  // 退稅試算（#refund）併進同一頁後也用 yen／mode／rate：各認各的
  const params = ownParams(useSearchParams(), "tax", true, ["refund"]);
  const [price, setPrice] = useState(() => params.get("yen")?.replace(/[^\d]/g, "") || "1000");
  const [mode, setMode] = useState<TaxMode>(() => pick(params.get("mode"), ["excl", "incl"] as const, "excl"));
  const [rate, setRate] = useState<TaxRate>(() => pick(params.get("rate"), [10, 8] as const, 10));
  // 台幣換算：各銀行最低的現金賣出；讀不到就不顯示台幣
  const [tries, setTries] = useState(0);
  const jpy = useJson<JpyRate>(tries ? `/api/jpy-rate?r=${tries}` : "/api/jpy-rate", undefined, isJpyRate);
  const sells = jpy && jpy !== "error" ? jpy.banks.map((b) => b.cashSell).filter((x): x is number => x != null) : [];
  const twdPerYen = sells.length ? Math.min(...sells) : null;
  // 台幣換算用的是哪一家（最低的現金賣出），第一屏標出來源與抓取時間
  const bestBank = jpy && jpy !== "error" && twdPerYen != null ? (jpy.banks.find((b) => b.cashSell === twdPerYen) ?? null) : null;

  // 網址帶了 ?yen 開進來的話，也讓退稅分頁用這個金額（沒帶就不寫，退稅分頁用自己的預設）
  useEffect(() => {
    if (params.get("yen")) setDraft({ price, mode, rate });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sync = (p: string, m: TaxMode, r: TaxRate) => {
    setPrice(p);
    setMode(m);
    setRate(r);
    replaceQuery(`?yen=${p}&mode=${m}&rate=${r}`);
    setDraft({ price: p, mode: m, rate: r });
  };

  const result = splitTax(Number(price), mode, rate);
  const seg = (on: boolean) =>
    `px-3 py-1.5 min-h-11 sm:min-h-0 text-xs font-mono border transition-colors ${on ? "border-(--accent) text-(--accent)" : "border-(--border) text-(--muted) hover:text-(--accent)"}`;

  return (
    // 2026-12-01（A21s 全站掃描）：原本外層固定 min-h-[360px]，實際內容桌機 176px、A21s 251px，結果下面空一大段。
    // 高度會變是因為兩組按鈕在手機上「排得下就同一行」，排不排得下看手機字型（A21s 一行、390px 的 iPhone 兩行）——
    // 手機改成固定各佔一行，高度就固定了，頁面的 Suspense fallback 照實際高度寫（japan-tax/page.tsx）
    <div>
      <div className="flex flex-col gap-5 sm:flex-row sm:flex-wrap sm:items-end sm:gap-6">
        <label className="flex flex-col gap-2 text-[11px] text-(--muted) font-mono tracking-wide">
          {ja ? "表示価格（円）" : en ? "Price shown (JPY)" : "標價（日圓）"}
          <input
            inputMode="numeric"
            value={price}
            onChange={(e) => sync(e.target.value.replace(/[^\d]/g, "").slice(0, 9), mode, rate)}
            className="w-40 bg-transparent border border-(--field-border) rounded-sm px-3 py-2 text-lg text-(--text) font-mono focus:outline-hidden focus:border-(--accent)"
          />
        </label>
        <fieldset className="flex flex-col gap-2">
          <legend className="text-[11px] text-(--muted) font-mono tracking-wide mb-2">{ja ? "表示価格は" : en ? "The price is" : "標價是"}</legend>
          <div className="flex">
            <button type="button" aria-pressed={mode === "excl"} className={`${seg(mode === "excl")} rounded-l-sm`} onClick={() => sync(price, "excl", rate)}>
              {ja ? "税抜（外税）" : en ? "Before tax (zeinuki)" : "未稅（税抜）"}
            </button>
            <button type="button" aria-pressed={mode === "incl"} className={`${seg(mode === "incl")} rounded-r-sm -ml-px`} onClick={() => sync(price, "incl", rate)}>
              {ja ? "税込（内税）" : en ? "Tax included (zeikomi)" : "含稅（税込）"}
            </button>
          </div>
        </fieldset>
        <fieldset className="flex flex-col gap-2">
          <legend className="text-[11px] text-(--muted) font-mono tracking-wide mb-2">{ja ? "税率" : en ? "Tax rate" : "稅率"}</legend>
          <div className="flex">
            <button type="button" aria-pressed={rate === 10} className={`${seg(rate === 10)} rounded-l-sm`} onClick={() => sync(price, mode, 10)}>
              10%
            </button>
            <button type="button" aria-pressed={rate === 8} className={`${seg(rate === 8)} rounded-r-sm -ml-px`} onClick={() => sync(price, mode, 8)}>
              {ja ? "8%（持ち帰りの飲食料品）" : en ? "8% (takeout food)" : "8%（外帶食品）"}
            </button>
          </div>
        </fieldset>
      </div>

      {/* 常見金額快速鍵（2026-12-02）：手機不用叫出鍵盤就能試；選中的金額反白 */}
      <div className="mt-4 flex flex-wrap gap-x-2 gap-y-1" role="group" aria-label={en ? "Quick amounts" : "常見金額"}>
        {QUICK.map((q) => (
          <button
            key={q}
            type="button"
            aria-pressed={price === String(q)}
            onClick={() => sync(String(q), mode, rate)}
            className={`px-3 py-1 min-h-11 sm:min-h-0 text-xs font-mono rounded-sm border transition-colors ${price === String(q) ? "border-(--accent) text-(--accent)" : "border-(--border) text-(--muted) hover:text-(--accent)"}`}
          >
            ¥{q.toLocaleString("en-US")}
          </button>
        ))}
      </div>

      {/* min-h：清空標價時結果換成一行「輸入標價」，下面的說明不要跟著往上跳 */}
      <div className="mt-8 sm:mt-10 min-h-16" aria-live="polite">
        {result ? (
          <dl className="grid grid-cols-3 gap-4 sm:gap-6">
            {(
              [
                [ja ? "税込（支払う金額）" : en ? "Tax included (you pay)" : "含稅（要付的錢）", result.incl],
                [ja ? "税抜" : en ? "Before tax" : "未稅", result.excl],
                [ja ? `消費税 ${rate}%` : en ? `Consumption tax ${rate}%` : `消費稅 ${rate}%`, result.tax],
              ] as const
            ).map(([term, v], i) => (
              <div key={term}>
                <dt className="text-[11px] text-(--muted) font-mono tracking-wide">{term}</dt>
                <dd className={`mt-1 text-xl font-light font-mono ${i === 0 ? "text-(--accent)" : "text-(--text)"}`}>{yen(v)}</dd>
                {twdPerYen && <dd className="text-[11px] text-(--muted) font-mono">≈ NT${Math.round(v * twdPerYen).toLocaleString("en-US")}</dd>}
              </div>
            ))}
          </dl>
        ) : (
          <p className="text-sm text-(--muted) font-light">{ja ? "価格を入力してください" : en ? "Enter a price" : "輸入標價"}</p>
        )}
      </div>
      <RateStamp bank={bestBank} locale={locale} />
      {jpy === "error" && (
        <LiveError
          className="mt-3"
          onRetry={() => setTries((n) => n + 1)}
          message={ja ? "為替レートを取得できないため、台湾ドル換算は表示していません。" : en ? "Exchange rates could not be loaded, so the NT$ conversion is hidden." : "匯率暫時讀不到，先不顯示台幣換算。"}
        />
      )}
    </div>
  );
}
