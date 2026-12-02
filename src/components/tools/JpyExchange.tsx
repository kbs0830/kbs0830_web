"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { replaceQuery } from "@/lib/client/tab-params";
import JpyQuickTable from "@/components/tools/JpyQuickTable";
import { Trend, usableJpyRate } from "@/components/live/JpyRateLive";
import { useJson } from "@/lib/client/hooks";
import type { JpyRate } from "@/lib/live/jpy-rate";
import { twClock as hm } from "@/lib/format";
import type { Locale } from "@/lib/i18n/config";
import { bankEn } from "@/lib/tools/tool-en-b";
import { bankJa } from "@/lib/tools/tool-ja";

// 日幣換匯比價（TODO J1，2026-11-24）：/api/jpy-rate 的台銀、玉山牌價（10 分鐘更新）＋Yahoo 近 90 天市場價。
// 算的都在瀏覽器：輸入的台幣金額只放在網址（?twd=），可以直接分享，不會送到伺服器。


const yen = (n: number) => `¥${Math.floor(n).toLocaleString("en-US")}`;
const rate4 = (n: number | null) => (n == null ? "–" : n.toFixed(4));
const DEFAULT_TWD = "30000";

/** 最新市場價在近 90 天裡的位置：回傳「比幾 % 的日子便宜」（匯率越低＝日幣越便宜） */
function cheaperThanPct(trend: { rate: number }[]): number | null {
  if (trend.length < 10) return null;
  const last = trend.at(-1)!.rate;
  return Math.round((trend.filter((p) => p.rate > last).length / trend.length) * 100);
}

export default function JpyExchange({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const ja = locale === "ja";
  const params = useSearchParams();
  const [twd, setTwd] = useState(() => params.get("twd")?.replace(/[^\d]/g, "") || DEFAULT_TWD);
  // 排序切換（2026-12-02）：預設換到最多的在前，也能反過來看最少的
  const [asc, setAsc] = useState(false);
  const data = usableJpyRate(useJson<JpyRate>("/api/jpy-rate"));

  const onChange = (v: string) => {
    const clean = v.replace(/[^\d]/g, "").slice(0, 9);
    setTwd(clean);
    replaceQuery(clean ? `?twd=${clean}` : "");
  };

  if (data === "error") {
    return (
      <p className="text-sm text-(--muted) font-light">
        {ja ? "銀行のレートを取得できませんでした（各行のサイトが応答していません）。しばらくしてからもう一度お試しください。" : en ? "Bank rates are unavailable right now (the banks' sites are not responding). Please try again later." : "銀行牌價暫時讀不到（銀行網站沒有回應），晚點再試。"}
      </p>
    );
  }

  const amount = Number(twd);
  const banks = (data?.banks ?? []).filter((b) => b.cashSell != null || b.spotSell != null);
  // 換現鈔拿到最多的排最上面（沒有現鈔牌價的銀行排後面，照即期排）
  const rows = banks
    .map((b) => ({
      ...b,
      cash: b.cashSell && amount > 0 ? amount / b.cashSell : null,
      spot: b.spotSell && amount > 0 ? amount / b.spotSell : null,
    }))
    .toSorted((a, b) => (b.cash ?? -1) - (a.cash ?? -1) || (b.spot ?? -1) - (a.spot ?? -1));
  if (asc) rows.reverse();
  const bestCash = Math.max(0, ...rows.map((r) => r.cash ?? 0));
  const bestSpot = Math.max(0, ...rows.map((r) => r.spot ?? 0));
  const pct = data ? cheaperThanPct(data.trend) : null;

  return (
    // 牌價還沒到的時候佔的高度跟頁面的 Suspense 佔位（tools/jpy/page.tsx）一樣、也跟載入後差不多（2026-12-01 量：桌機 743px、手機 684px）。
    // 原本固定 min-h-[480px]：水合後先縮成 480、牌價到了再長回 743，下面的說明在 1080 高的螢幕上跳上來又被推下去（CLS 0.023）。
    // 只在載入中給：牌價到了之後高度交給內容，不留空白
    <div className={data === null ? "min-h-[1602px] sm:min-h-[1553px]" : undefined} aria-busy={data === null}>
      {data && data.banks.length > 0 && <JpyQuickTable banks={data.banks} locale={locale} />}
      {/* 常用金額對照表在牌價到了才出現，會把下面整塊推下去（2026-12-02 量：手機 905px、桌機 810～830px，CLS 0.153）：載入中先佔同樣高度 */}
      {data === null && <div aria-hidden className="h-[905px] sm:h-[820px]" />}
      <label className="flex flex-col gap-2 text-[11px] text-(--muted) font-mono tracking-wide">
        {ja ? "両替したい台湾ドル · TWD" : en ? "NT$ to exchange · TWD" : "要換的台幣 · TWD"}
        <input
          inputMode="numeric"
          value={twd}
          onChange={(e) => onChange(e.target.value)}
          className="w-48 bg-transparent border border-(--border) rounded-sm px-3 py-2 text-lg text-(--text) font-mono focus:outline-hidden focus:border-(--accent)"
        />
      </label>

      <div className="mt-8 flex flex-wrap items-center gap-2" role="group" aria-label={ja ? "並び順" : en ? "Sort order" : "排序"}>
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
              <th className="py-2 font-normal text-right">{ja ? "現金（窓口）" : en ? "Cash (at the counter)" : "換現鈔（櫃台）"}</th>
              <th className="py-2 font-normal text-right">{ja ? "外貨口座（即期）" : en ? "Foreign-currency account (spot)" : "換到外幣帳戶（即期）"}</th>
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
                  <td className="py-3 text-(--text)">
                    {/* 「華南銀行（只有即期）」：手機上括號那段自己一行、小字（2026-11-30 A21s 截圖：被斷成「只有即／期）」）；桌機照舊同一行 */}
                    {ja ? bankJa(r.name).name : en ? bankEn(r.name).name : r.name.split("（")[0]}
                    {ja
                      ? bankJa(r.name).note && <span className="block sm:inline text-[11px] sm:text-[length:inherit] text-(--muted) sm:text-(--text)">（{bankJa(r.name).note}）</span>
                      : en
                      ? bankEn(r.name).note && <span className="block sm:inline text-[11px] sm:text-[length:inherit] text-(--muted) sm:text-(--text)"> ({bankEn(r.name).note})</span>
                      : r.name.includes("（") && <span className="block sm:inline text-[11px] sm:text-[length:inherit] text-(--muted) sm:text-(--text)">（{r.name.split("（")[1]}</span>}
                    {r.stale && <span className="ml-2 text-[11px] text-(--muted) font-mono">{ja ? `（台湾時間 ${hm(r.at)} のデータ）` : en ? `(data from ${hm(r.at)}, Taipei time)` : `（${hm(r.at)} 的資料）`}</span>}
                  </td>
                  <Cell value={r.cash} best={bestCash} rate={r.cashSell} locale={locale} />
                  <Cell value={r.spot} best={bestSpot} rate={r.spotSell} locale={locale} />
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {pct != null && data && (
        <p className="mt-8 text-sm font-light text-(--text) leading-relaxed" aria-live="polite">
          {ja ? (
            <>
              現在の市場レートは <span className="font-mono">{data.trend.at(-1)!.rate.toFixed(4)}</span>（1円あたりの台湾ドル）で、過去90日のうち <span className="text-(--accent) font-mono">{pct}%</span> の日より円が安い水準です
              {pct >= 70 ? "——円を買うなら良いタイミングです。" : pct <= 30 ? "——円高ぎみです。急がなければ待つのも一つの手です。" : "——平均的な水準です。"}
            </>
          ) : en ? (
            <>
              The market rate is <span className="font-mono">{data.trend.at(-1)!.rate.toFixed(4)}</span> now, cheaper than on <span className="text-(--accent) font-mono">{pct}%</span> of the last 90 days
              {pct >= 70 ? " — a good time to buy." : pct <= 30 ? " — on the expensive side; wait if you are not in a hurry." : " — about average."}
            </>
          ) : (
            <>
              現在的市場價 <span className="font-mono">{data.trend.at(-1)!.rate.toFixed(4)}</span>，
              比近 90 天裡 <span className="text-(--accent) font-mono">{pct}%</span> 的日子便宜
              {pct >= 70 ? "——算是好時機。" : pct <= 30 ? "——偏貴，不急的話可以再等等。" : "——普普通通。"}
            </>
          )}
        </p>
      )}

      {data && data.trend.length > 1 && <Trend points={data.trend} locale={locale} />}
    </div>
  );
}

function Cell({ value, best, rate, locale }: { value: number | null; best: number; rate: number | null; locale: Locale }) {
  const en = locale === "en";
  const ja = locale === "ja";
  if (value == null) return <td className="py-3 text-right text-(--muted) font-mono">–</td>;
  const isBest = Math.floor(value) === Math.floor(best);
  return (
    <td className="py-3 text-right">
      <span className={`font-mono ${isBest ? "text-(--accent)" : "text-(--text)"}`}>{yen(value)}</span>
      <span className="block text-[11px] text-(--muted) font-mono">
        {ja ? (isBest ? "最も多い" : `${yen(best - value)} 少ない`) : en ? (isBest ? "Most" : `${yen(best - value)} less`) : isBest ? "最多" : `少 ${yen(best - value)}`} · {ja ? "レート" : en ? "rate" : "牌價"} {rate4(rate)}
      </span>
    </td>
  );
}
