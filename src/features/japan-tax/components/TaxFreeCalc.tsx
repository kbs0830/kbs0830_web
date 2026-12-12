"use client";

import { useId, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import { useJson } from "@/shared/client/hooks";
import { isJpyRate } from "@/features/jpy/lib/jpy-rate-guard";
import type { JpyRate } from "@/features/jpy/lib/jpy-rate";
import { nf } from "@/shared/format";
import { TAX_FREE_MIN_EXCL, isRefundSystem, refundDeadline, taxFreeBasket, type TaxMode, type TaxRate } from "@/features/japan-tax/lib/japan-tax";
import { bestCashSell } from "@/features/jpy/lib/yen-card";
import { formatIn } from "@/features/timestamp/lib/timestamp";
import type { Locale } from "@/shared/i18n/config";
import { ownParams, replaceQuery } from "@/shared/client/tab-params";
import { getDraft, getServerDraft, subscribeDraft } from "@/features/japan-tax/lib/shared-draft";

// 2026-12-02：改成多筆金額（同一家店同一天，可加減列，每列可選 10%／8%）。網址 ?yen=11000,3000&r=10,8 可分享；舊的單筆網址 ?yen=11000&rate=10 照樣能開。
// 日本退稅（免稅）試算：2026-11-01 起的「リファンド方式」。全部在瀏覽器算；網址 ?yen=&mode=&rate=&date= 可以分享。
// 規則依據與限制寫在 features/japan-tax/lib/japan-tax.ts；這裡只算消費稅本身，退稅業者或店家可能收的手續費不在內。
const noop = () => () => {};
const jpToday = () => formatIn(new Date(), "Asia/Tokyo").slice(0, 10);
const yen = (n: number) => `¥${nf.format(n)}`;
const field = "bg-transparent border border-(--border) rounded-sm px-3 py-2 min-h-11 text-base text-(--text) font-mono focus:outline-hidden focus:border-(--accent)";
const lbl = "flex flex-col gap-2 text-[11px] text-(--muted) font-mono tracking-wide";
const seg = (on: boolean) => `px-3 py-1.5 min-h-11 text-sm border transition-colors ${on ? "border-(--accent) text-(--accent)" : "border-(--border) text-(--muted) hover:text-(--accent)"}`;

type Row = { id: number; amt: string; rate: TaxRate };
const MAX_ROWS = 10;
const cleanAmt = (s: string) => s.replace(/\D/g, "").slice(0, 9);

export default function TaxFreeCalc({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const ja = locale === "ja";
  const uid = useId();
  // 併進日本消費稅那頁的 #refund 分頁：只認 #refund 時的參數（跟消費稅分頁的 yen／mode／rate 同名）
  const p = ownParams(useSearchParams(), "refund", false, ["tax"]);
  const today = useSyncExternalStore(noop, jpToday, () => "");
  const [rowsOwn, setRows] = useState<Row[]>(() => {
    const amts = (p.get("yen") ?? "").split(",").map(cleanAmt).slice(0, MAX_ROWS);
    const def: TaxRate = p.get("rate") === "8" ? 8 : 10;
    const rs = (p.get("r") ?? "").split(",");
    const list = amts.length && amts.some(Boolean) ? amts : ["11000"];
    return list.map((amt, i) => ({ id: i, amt, rate: rs[i] === "8" ? 8 : rs[i] === "10" ? 10 : def }));
  });
  const [nextId, setNextId] = useState(() => rowsOwn.length);
  const [modeOwn, setMode] = useState<TaxMode>(() => (p.get("mode") === "excl" ? "excl" : "incl"));
  // 切過來時帶上消費稅分頁剛輸入的金額（2026-12-13）：這裡還沒自己動過（也沒用網址帶參數進來）就用那份；動過之後以這裡的為準
  const draft = useSyncExternalStore(subscribeDraft, getDraft, getServerDraft);
  const [edited, setEdited] = useState(() => p.has("yen"));
  const useDraft = !edited && draft != null;
  const rows: Row[] = useDraft ? [{ id: 0, amt: draft.price, rate: draft.rate }] : rowsOwn;
  const mode: TaxMode = useDraft ? draft.mode : modeOwn;
  const [dateIn, setDateIn] = useState<string | null>(() => (/^\d{4}-\d{2}-\d{2}$/.test(p.get("date") ?? "") ? p.get("date") : null));
  const date = dateIn ?? today;

  const jpy = useJson<JpyRate>("/api/jpy-rate", undefined, isJpyRate);
  const best = jpy && jpy !== "error" ? bestCashSell(jpy.banks) : null;

  const sync = (rs: Row[], m: TaxMode, d: string | null) =>
    replaceQuery(`?${new URLSearchParams({ yen: rs.map((x) => x.amt).join(","), r: rs.map((x) => x.rate).join(","), mode: m, ...(d ? { date: d } : {}) })}`);
  const update = (rs: Row[]) => {
    setEdited(true);
    setRows(rs);
    sync(rs, mode, dateIn);
  };
  const r = taxFreeBasket(rows.map((x) => ({ amount: Number(x.amt), rate: x.rate })), mode);
  const deadline = date ? refundDeadline(date) : null;
  const twd = (v: number) => (best ? ` ≈ NT$${nf.format(Math.round(v * best.rate))}` : "");
  const t = (zh: string, e: string, j: string) => (ja ? j : en ? e : zh);

  return (
    <div className="space-y-8 min-h-[420px]">
      <div className="space-y-6">
        <fieldset className="space-y-2 min-w-0">
          <legend className="text-[11px] text-(--muted) font-mono tracking-wide mb-2">{t("同一家店、同一天買的每一筆（日圓）", "Each purchase at one store on one day (JPY)", "同じ店・同じ日に買った商品ごとの金額（円）")}</legend>
          {rows.map((row, i) => (
            <div key={row.id} className="flex items-center gap-2">
              <input
                id={`${uid}-${row.id}`}
                aria-label={t(`第 ${i + 1} 筆金額`, `Amount ${i + 1}`, `${i + 1}件目の金額`)}
                inputMode="decimal"
                autoComplete="off"
                placeholder="0"
                value={row.amt}
                onChange={(e) => update(rows.map((x) => (x.id === row.id ? { ...x, amt: cleanAmt(e.target.value) } : x)))}
                className={`${field} min-w-0 flex-1 sm:flex-none sm:w-44`}
              />
              <div className="flex shrink-0" role="group" aria-label={t("稅率", "Tax rate", "税率")}>
                <button type="button" aria-pressed={row.rate === 10} className={`${seg(row.rate === 10)} rounded-l-sm`} onClick={() => update(rows.map((x) => (x.id === row.id ? { ...x, rate: 10 } : x)))}>
                  10%
                </button>
                <button type="button" aria-pressed={row.rate === 8} aria-label={t("8%（食品）", "8% (food)", "8%（飲食料品）")} className={`${seg(row.rate === 8)} rounded-r-sm -ml-px`} onClick={() => update(rows.map((x) => (x.id === row.id ? { ...x, rate: 8 } : x)))}>
                  8%
                </button>
              </div>
              {rows.length > 1 && (
                <button type="button" aria-label={t(`刪除第 ${i + 1} 筆`, `Remove amount ${i + 1}`, `${i + 1}件目を削除`)} className="shrink-0 min-h-11 min-w-11 border border-(--border) rounded-sm text-(--muted) hover:text-(--accent) text-lg" onClick={() => update(rows.filter((x) => x.id !== row.id))}>
                  ×
                </button>
              )}
            </div>
          ))}
          {rows.length < MAX_ROWS && (
            <button
              type="button"
              className="min-h-11 px-4 border border-(--border) rounded-sm text-sm text-(--muted) hover:text-(--accent) hover:border-(--accent) transition-colors"
              onClick={() => {
                setNextId(nextId + 1);
                update([...rows, { id: nextId, amt: "", rate: 10 }]);
              }}
            >
              {t("＋ 加一筆", "+ Add an amount", "＋ 1件追加")}
            </button>
          )}
          <p className="text-xs font-light text-(--muted)">{t("8% 只有外帶食品、飲料；其他商品都是 10%。", "8% applies only to takeaway food and drinks; everything else is 10%.", "8%は持ち帰りの飲食料品だけです。ほかの商品は10%です。")}</p>
        </fieldset>
        <div className="flex flex-wrap items-end gap-6">
          <fieldset className="flex flex-col gap-2">
            <legend className="text-[11px] text-(--muted) font-mono tracking-wide mb-2">{t("金額是", "The amounts are", "金額は")}</legend>
            <div className="flex">
              <button type="button" aria-pressed={mode === "incl"} className={`${seg(mode === "incl")} rounded-l-sm`} onClick={() => { setEdited(true); setRows(rows); setMode("incl"); sync(rows, "incl", dateIn); }}>
                {t("含稅（收據總額）", "Tax included (receipt total)", "税込（レシートの合計）")}
              </button>
              <button type="button" aria-pressed={mode === "excl"} className={`${seg(mode === "excl")} rounded-r-sm -ml-px`} onClick={() => { setEdited(true); setRows(rows); setMode("excl"); sync(rows, "excl", dateIn); }}>
                {t("未稅（税抜）", "Before tax (zeinuki)", "税抜")}
              </button>
            </div>
          </fieldset>
          <label className={lbl}>
            {t("購買日", "Purchase date", "購入日")}
            <input
              type="date"
              value={date}
              onChange={(e) => {
                if (!e.target.value) return;
                setDateIn(e.target.value);
                sync(rows, mode, e.target.value);
              }}
              className={field}
            />
          </label>
        </div>
      </div>

      {r ? (
        <div className="space-y-6" aria-live="polite">
          <p className={`text-lg font-light ${r.eligible ? "text-(--accent)" : "text-(--text)"}`}>
            {ja
              ? r.eligible
                ? `免税の基準を満たしています：還付の目安 ${yen(r.refund)}${twd(r.refund)}`
                : `免税の基準に届いていません：税抜合計 ${yen(TAX_FREE_MIN_EXCL)} が必要です。現在 ${yen(r.excl)}、あと ${yen(r.shortBy)} です`
              : en
              ? r.eligible
                ? `Meets the tax-free threshold: estimated refund ${yen(r.refund)}${twd(r.refund)}`
                : `Below the tax-free threshold: you need ${yen(TAX_FREE_MIN_EXCL)} before tax; you have ${yen(r.excl)}, ${yen(r.shortBy)} short`
              : r.eligible
                ? `達到免稅門檻：預計可退 ${yen(r.refund)}${twd(r.refund)}`
                : `還沒達到免稅門檻：稅抜合計要 ${yen(TAX_FREE_MIN_EXCL)}，目前 ${yen(r.excl)}，還差 ${yen(r.shortBy)}`}
          </p>
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-(--border) border border-(--border) rounded-sm overflow-hidden">
            {[
              [yen(r.incl), ja ? "店頭で支払う金額（税込）" : en ? "Paid at the store (tax included)" : "店頭付的錢（含稅）"],
              [yen(r.excl), ja ? "税抜金額（基準の判定に使う）" : en ? "Amount before tax (for the threshold)" : "稅抜金額（判斷門檻用）"],
              [yen(r.refund), ja ? "還付される消費税の目安" : en ? "Estimated consumption tax refund" : "預計退回消費稅"],
              [yen(r.net), ja ? "還付後の実質負担" : en ? "Actual cost after refund" : "退稅後實際花費"],
            ].map(([v, l]) => (
              <div key={l} className="bg-(--bg) px-4 py-4 flex flex-col-reverse">
                <dt className="text-[11px] text-(--muted) font-mono tracking-wide">{l}</dt>
                <dd className="text-xl font-light text-(--text) font-mono mb-1">{v}</dd>
              </div>
            ))}
          </dl>
          {date && !isRefundSystem(date) && (
            <p className="text-sm font-light text-(--warn)">
              {ja ? "2026-11-01 より前の購入は旧制度（店頭でその場で免税）にあたるため、このページの手続きと期限は当てはまりません。" : en ? "Purchases before 2026-11-01 fall under the old system (tax waived at the register), so the process and deadline on this page do not apply." : "購買日早於 2026-11-01：那時是舊制（店頭當場免稅），這頁的流程跟期限不適用。"}
            </p>
          )}
          {date && isRefundSystem(date) && deadline && (
            <p className="text-sm font-light text-(--text)">
              {ja ? (
                <>
                  税関での確認期限：<span className="font-mono text-(--accent)">{deadline}</span>（購入日の翌日から90日以内。出国する空港・港で手続きします）。
                </>
              ) : en ? (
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
        <p className="text-sm font-light text-(--muted)">{ja ? "金額を入力すると計算します。" : en ? "Enter an amount to calculate." : "輸入金額就會算。"}</p>
      )}

      <section aria-labelledby="tf-steps" className="space-y-3 pt-2">
        <h2 id="tf-steps" className="text-[11px] text-(--muted) font-mono tracking-wide">
          {ja ? "2026年11月からの流れ（リファンド方式）" : en ? "How it works from November 2026 (the refund method)" : "2026-11 起的流程（リファンド方式）"}
        </h2>
        {ja ? (
          <>
            <ol className="list-decimal pl-5 space-y-1.5 text-sm font-light text-(--text) leading-relaxed">
              <li>
                免税店でパスポートを提示し、<strong className="font-normal">まず税込の金額を支払います</strong>（その場では税が引かれなくなります）。
              </li>
              <li>
                同じ店・同じ日の買い物が税抜で合計 {yen(TAX_FREE_MIN_EXCL)} 以上であること。商品は<strong className="font-normal">日本から持ち出す</strong>必要があり、別送（自宅などへ送る）の商品は対象外です。
              </li>
              <li>購入日の翌日から90日以内に、出国する空港の免税手続き端末にパスポートをかざします。税関の検査が必要かどうかは、システムが判定します。</li>
              <li>確認が済むと、店舗または還付を扱う事業者が、それぞれの方法で消費税を返します。</li>
            </ol>
            <p className="text-xs font-light text-(--muted) leading-relaxed">1回の購入記録のうち、1点でも手元になければ、その記録全体が確認できません。</p>
          </>
        ) : en ? (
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
