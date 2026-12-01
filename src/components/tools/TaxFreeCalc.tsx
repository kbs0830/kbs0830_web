"use client";

import { useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import { useJson } from "@/lib/client/hooks";
import type { JpyRate } from "@/lib/live/jpy-rate";
import { nf } from "@/lib/format";
import { TAX_FREE_MIN_EXCL, isRefundSystem, refundDeadline, taxFreeCheck, type TaxMode, type TaxRate } from "@/lib/tools/japan-tax";
import { bestCashSell } from "@/lib/tools/yen-card";
import { formatIn } from "@/lib/tools/timestamp";
import type { Locale } from "@/lib/i18n/config";

// 日本退稅（免稅）試算：2026-11-01 起的「リファンド方式」。全部在瀏覽器算；網址 ?yen=&mode=&rate=&date= 可以分享。
// 規則依據與限制寫在 lib/tools/japan-tax.ts；這裡只算消費稅本身，退稅業者或店家可能收的手續費不在內。
const noop = () => () => {};
const jpToday = () => formatIn(new Date(), "Asia/Tokyo").slice(0, 10);
const yen = (n: number) => `¥${nf.format(n)}`;
const field = "bg-transparent border border-(--border) rounded-sm px-3 py-2 text-lg text-(--text) font-mono focus:outline-none focus:border-(--accent)";
const lbl = "flex flex-col gap-2 text-[11px] text-(--muted) font-mono tracking-wide";
const seg = (on: boolean) => `px-3 py-1.5 text-xs border transition-colors ${on ? "border-(--accent) text-(--accent)" : "border-(--border) text-(--muted) hover:text-(--accent)"}`;

export default function TaxFreeCalc({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const p = useSearchParams();
  const today = useSyncExternalStore(noop, jpToday, () => "");
  const [price, setPrice] = useState(() => p.get("yen")?.replace(/\D/g, "").slice(0, 9) || "11000");
  const [mode, setMode] = useState<TaxMode>(() => (p.get("mode") === "excl" ? "excl" : "incl"));
  const [rate, setRate] = useState<TaxRate>(() => (p.get("rate") === "8" ? 8 : 10));
  const [dateIn, setDateIn] = useState<string | null>(() => (/^\d{4}-\d{2}-\d{2}$/.test(p.get("date") ?? "") ? p.get("date") : null));
  const date = dateIn ?? today;

  const jpy = useJson<JpyRate>("/api/jpy-rate");
  const best = jpy && jpy !== "error" ? bestCashSell(jpy.banks) : null;

  const sync = (n: Record<string, string>) => history.replaceState(null, "", `?${new URLSearchParams({ yen: price, mode, rate: String(rate), ...(dateIn ? { date: dateIn } : {}), ...n })}`);
  const r = taxFreeCheck(Number(price), mode, rate);
  const deadline = date ? refundDeadline(date) : null;
  const twd = (v: number) => (best ? ` ≈ NT$${nf.format(Math.round(v * best.rate))}` : "");

  return (
    <div className="space-y-8 min-h-[420px]">
      <div className="flex flex-wrap items-end gap-6">
        <label className={lbl}>
          {en ? "Amount bought at one store on one day (JPY)" : "同一家店、同一天買的金額（日圓）"}
          <input
            inputMode="numeric"
            value={price}
            onChange={(e) => {
              const v = e.target.value.replace(/\D/g, "").slice(0, 9);
              setPrice(v);
              sync({ yen: v });
            }}
            className={`${field} w-44`}
          />
        </label>
        <fieldset className="flex flex-col gap-2">
          <legend className="text-[11px] text-(--muted) font-mono tracking-wide mb-2">{en ? "The amount is" : "金額是"}</legend>
          <div className="flex">
            <button type="button" aria-pressed={mode === "incl"} className={`${seg(mode === "incl")} rounded-l-sm`} onClick={() => { setMode("incl"); sync({ mode: "incl" }); }}>
              {en ? "Tax included (receipt total)" : "含稅（收據總額）"}
            </button>
            <button type="button" aria-pressed={mode === "excl"} className={`${seg(mode === "excl")} rounded-r-sm -ml-px`} onClick={() => { setMode("excl"); sync({ mode: "excl" }); }}>
              {en ? "Before tax (zeinuki)" : "未稅（税抜）"}
            </button>
          </div>
        </fieldset>
        <fieldset className="flex flex-col gap-2">
          <legend className="text-[11px] text-(--muted) font-mono tracking-wide mb-2">{en ? "Tax rate" : "稅率"}</legend>
          <div className="flex">
            <button type="button" aria-pressed={rate === 10} className={`${seg(rate === 10)} rounded-l-sm`} onClick={() => { setRate(10); sync({ rate: "10" }); }}>
              10%
            </button>
            <button type="button" aria-pressed={rate === 8} className={`${seg(rate === 8)} rounded-r-sm -ml-px`} onClick={() => { setRate(8); sync({ rate: "8" }); }}>
              {en ? "8% (food)" : "8%（食品）"}
            </button>
          </div>
        </fieldset>
        <label className={lbl}>
          {en ? "Purchase date" : "購買日"}
          <input
            type="date"
            value={date}
            onChange={(e) => {
              if (!e.target.value) return;
              setDateIn(e.target.value);
              sync({ date: e.target.value });
            }}
            className={`${field} text-base`}
          />
        </label>
      </div>

      {r ? (
        <div className="space-y-6" aria-live="polite">
          <p className={`text-lg font-light ${r.eligible ? "text-(--accent)" : "text-(--text)"}`}>
            {en
              ? r.eligible
                ? `Meets the tax-free threshold: estimated refund ${yen(r.refund)}${twd(r.refund)}`
                : `Below the tax-free threshold: you need ${yen(TAX_FREE_MIN_EXCL)} before tax; you have ${yen(r.excl)}, ${yen(r.shortBy)} short`
              : r.eligible
                ? `達到免稅門檻：預計可退 ${yen(r.refund)}${twd(r.refund)}`
                : `還沒達到免稅門檻：稅抜合計要 ${yen(TAX_FREE_MIN_EXCL)}，目前 ${yen(r.excl)}，還差 ${yen(r.shortBy)}`}
          </p>
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-(--border) border border-(--border) rounded-sm overflow-hidden">
            {[
              [yen(r.incl), en ? "Paid at the store (tax included)" : "店頭付的錢（含稅）"],
              [yen(r.excl), en ? "Amount before tax (for the threshold)" : "稅抜金額（判斷門檻用）"],
              [yen(r.refund), en ? "Estimated consumption tax refund" : "預計退回消費稅"],
              [yen(r.net), en ? "Actual cost after refund" : "退稅後實際花費"],
            ].map(([v, l]) => (
              <div key={l} className="bg-(--bg) px-4 py-4 flex flex-col-reverse">
                <dt className="text-[11px] text-(--muted) font-mono tracking-wide">{l}</dt>
                <dd className="text-xl font-light text-(--text) font-mono mb-1">{v}</dd>
              </div>
            ))}
          </dl>
          {date && !isRefundSystem(date) && (
            <p className="text-sm font-light text-(--warn)">
              {en ? "Purchases before 2026-11-01 fall under the old system (tax waived at the register), so the process and deadline on this page do not apply." : "購買日早於 2026-11-01：那時是舊制（店頭當場免稅），這頁的流程跟期限不適用。"}
            </p>
          )}
          {date && isRefundSystem(date) && deadline && (
            <p className="text-sm font-light text-(--text)">
              {en ? (
                <>
                  Customs confirmation deadline: <span className="font-mono text-(--accent)">{deadline}</span> (within 90 days from the day after purchase, done at the airport or port you leave from).
                </>
              ) : (
                <>
                  海關確認期限：<span className="font-mono text-(--accent)">{deadline}</span>（購買日翌日起算 90 天內，要從出境的機場／港口辦）。
                </>
              )}
            </p>
          )}
        </div>
      ) : (
        <p className="text-sm font-light text-(--muted)">{en ? "Enter an amount to calculate." : "輸入金額就會算。"}</p>
      )}

      <section aria-labelledby="tf-steps" className="space-y-3 pt-2">
        <h2 id="tf-steps" className="text-[11px] text-(--muted) font-mono tracking-wide">
          {en ? "How it works from November 2026 (the refund method)" : "2026-11 起的流程（リファンド方式）"}
        </h2>
        {en ? (
          <>
            <ol className="list-decimal pl-5 space-y-1.5 text-sm font-light text-(--text) leading-relaxed">
              <li>
                At a tax-free store, show your passport and <strong className="font-normal">pay the tax-included price first</strong> (the tax is no longer taken off at the register).
              </li>
              <li>
                Spend at least {yen(TAX_FREE_MIN_EXCL)} before tax at one store in one day, and <strong className="font-normal">take the goods out of Japan</strong>; items you ship home do not qualify.
              </li>
              <li>Within 90 days from the day after purchase, scan your passport at the tax-free terminal at the airport you leave from; the system decides whether customs needs to inspect the goods.</li>
              <li>Once confirmed, the store or the refund operator returns the consumption tax by its own method.</li>
            </ol>
            <p className="text-xs font-light text-(--muted) leading-relaxed">If even one item in a purchase record is not with you, the whole record cannot be confirmed.</p>
          </>
        ) : (
          <>
            <ol className="list-decimal pl-5 space-y-1.5 text-sm font-light text-(--text) leading-relaxed">
              <li>在免稅店出示護照，<strong className="font-normal">先付含稅價</strong>（不再當場扣稅）。</li>
              <li>同一家店、同一天、稅抜合計滿 {yen(TAX_FREE_MIN_EXCL)}；東西要<strong className="font-normal">帶出國</strong>，別送（寄回家）的拿不到退稅。</li>
              <li>購買日翌日起 90 天內，在出境機場的免稅手續端末刷護照，系統判定要不要海關檢查。</li>
              <li>通過確認後，消費稅由店家或退稅業者依他們的方式退回。</li>
            </ol>
            <p className="text-xs font-light text-(--muted) leading-relaxed">同一筆購買記錄裡只要有一件沒帶在身上，整筆都不能確認。</p>
          </>
        )}
      </section>
    </div>
  );
}
