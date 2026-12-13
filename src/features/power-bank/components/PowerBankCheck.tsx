"use client";

import { useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { AIRLINES, airlineVerdict, checkPowerBank, fmtWh, LIMITS, whFromMah, worstLevel } from "@/features/power-bank/lib/rules";
import { MARK, VERDICT_MARK } from "@/features/power-bank/components/marks";
import WhScale from "@/features/power-bank/components/WhScale";
import AnswerBar from "@/shared/tool-kit/AnswerBar";

// 行動電源帶上飛機檢查：mAh＋電壓（或直接輸入 Wh）→ Wh → 刻度條＋白話結論＋各航空公司。全部在瀏覽器算、不存輸入；
// 有填的欄位寫進網址（replaceState），可以把結果傳給同行的人。規則與數字在 features/power-bank/lib/rules.ts
const field = "w-full min-w-0 bg-transparent border border-(--border) rounded-sm px-3 py-2 text-base text-(--text) focus:outline-hidden focus:border-(--accent)";
const lbl = "flex min-w-0 flex-col gap-2 text-[11px] text-(--muted) font-mono tracking-wide";
const btn = "min-w-11 min-h-11 border border-(--border) rounded-sm text-(--text) hover:border-(--accent) disabled:opacity-30 disabled:hover:border-(--border)";
const chip = "min-h-11 px-3 rounded-sm border text-sm";
const PRESETS = [5000, 10000, 20000, 27000];

const num = (v: string | null, max: number) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.min(n, max) : 0;
};

function NumField({ label, value, onChange, unit, max, hint, id }: { label: string; value: number; onChange: (n: number) => void; unit: string; max: number; hint?: ReactNode; id: string }) {
  return (
    <label className={lbl}>
      {label}
      <span className="flex items-center gap-2">
        <input id={id} type="number" inputMode="decimal" min={0} max={max} step="any" value={value || ""} placeholder="0" onChange={(e) => onChange(num(e.target.value, max))} className={field} />
        <span className="shrink-0 text-sm font-light text-(--muted)">{unit}</span>
      </span>
      {hint}
    </label>
  );
}

export default function PowerBankCheck({ locale = "zh-Hant" }: { locale?: "zh-Hant" | "ja" }) {
  const ja = locale === "ja";
  const t = (zh: string, jaText: string) => (ja ? jaText : zh);
  const p = useSearchParams();
  const [mode, setMode] = useState<"mah" | "wh">(() => (p.get("wh") ? "wh" : "mah"));
  const [mah, setMah] = useState(() => (p.get("wh") ? 0 : num(p.get("mah"), 1_000_000) || 20000));
  const [volt, setVolt] = useState(() => num(p.get("v"), 100) || LIMITS.defaultV);
  const [whIn, setWhIn] = useState(() => num(p.get("wh"), 100_000));
  const [qty, setQty] = useState(() => Math.min(10, Math.max(1, Math.round(num(p.get("n"), 10)) || 1)));
  // 網址沒帶任何輸入、使用者也還沒動過＝畫面上的 74 Wh 是預設範例（20,000 mAh × 3.7 V），不是通用答案
  const [touched, setTouched] = useState(() => p.has("mah") || p.has("wh") || p.has("v") || p.has("n"));

  const sync = (next: { mode?: "mah" | "wh"; mah?: number; volt?: number; whIn?: number; qty?: number }) => {
    setTouched(true);
    const m = next.mode ?? mode;
    const q = new URLSearchParams();
    if (m === "wh") {
      const w = next.whIn ?? whIn;
      if (w) q.set("wh", String(w));
    } else {
      const a = next.mah ?? mah;
      const v = next.volt ?? volt;
      if (a) q.set("mah", String(a));
      if (v && v !== LIMITS.defaultV) q.set("v", String(v));
    }
    const n = next.qty ?? qty;
    if (n > 1) q.set("n", String(n));
    const s = q.toString();
    history.replaceState(null, "", s ? `?${s}` : location.pathname);
  };

  const usedVolt = volt > 0 ? volt : LIMITS.defaultV;
  const wh = mode === "wh" ? whIn : whFromMah(mah, usedVolt);
  const findings = checkPowerBank({ wh, qty });
  const overall = worstLevel(findings);
  // 容量在 100 Wh 以下時結論句已經把話說完，不再重複一列；有要注意的（先問、超過、不能帶）才逐條列出
  const rows = findings.filter((f) => !(f.id === "wh" && f.level === "ok"));
  const headline = !findings.length
    ? t("輸入 mAh 和電壓（或直接輸入 Wh），答案會即時出現在這裡。", "mAhと電圧（またはWh）を入力すると、ここに結果が出ます。")
    : {
        ok: t("可以帶：100 Wh 以下，隨身帶上飛機，不用事先申請；不能託運。", "持込み可：100Wh以下。機内に持ち込めます（事前申請は不要）。預け入れは不可。"),
        ask: t("先問航空公司再帶。", "航空会社により扱いが異なります。搭乗前に確認してください。"),
        over: t("數量超過：每人最多 2 顆。", "個数超過：1人2個までです。"),
        banned: t("不能帶。", "持込めません。"),
      }[overall];

  return (
    <div className="space-y-8">
      <div id="pb-result" className="scroll-mt-24 rounded-sm border border-(--border) bg-(--surface) p-4 space-y-4" aria-live="polite" data-testid="pb-result">
        {findings.length > 0 && (
          <p className="font-mono text-3xl font-light tabular-nums text-(--text)" data-testid="pb-wh">
            {fmtWh(wh)} <span className="text-base text-(--muted)">Wh</span>
          </p>
        )}
        {findings.length > 0 && !touched && (
          <p className="-mt-2 text-xs font-light text-(--muted) leading-relaxed text-pretty" data-testid="pb-example">
            {t(
              `這是預設範例：${mah.toLocaleString("en-US")} mAh × ${usedVolt} V ÷ 1000 ＝ ${fmtWh(wh)} Wh。在下面改成你的行動電源，結果會跟著變。`,
              `これは初期値の例です：${mah.toLocaleString("en-US")}mAh × ${usedVolt}V ÷ 1000 ＝ ${fmtWh(wh)}Wh。下で手持ちのモバイルバッテリーの数値に変えると、結果も変わります。`,
            )}
          </p>
        )}
        <p className={`text-lg font-light text-pretty ${findings.length ? MARK[overall].cls : "text-(--muted)"}`}>
          {findings.length > 0 && <span aria-hidden="true">{MARK[overall].sym} </span>}
          {headline}
        </p>
        <WhScale wh={wh} locale={locale} />
        {/* 手機：標籤在上、句子在下（句子很長，左右並排時句子只剩一半寬）；sm 以上並排 */}
        {rows.length > 0 && (
          <ul className="divide-y divide-(--border) border-t border-(--border)">
            {rows.map((f) => (
              <li key={f.id} className="flex flex-col gap-1 py-2.5 sm:flex-row sm:gap-3">
                <span className={`${ja ? "sm:w-20" : "sm:w-24"} shrink-0 text-[13px] font-mono ${MARK[f.level].cls}`}>
                  {MARK[f.level].sym} {ja ? MARK[f.level].ja : MARK[f.level].zh}
                </span>
                <span className="text-sm font-light text-(--text) leading-relaxed text-pretty">{ja ? f.ja : f.zh}</span>
              </li>
            ))}
          </ul>
        )}
        {findings.length > 0 && (
          <div className="border-t border-(--border) pt-3">
            <p className="text-[11px] text-(--muted) font-mono tracking-wide">{t("單顆這個容量，在各家航空公司（顆數另計）", "1個あたりこの容量は、各航空会社で（個数は別）")}</p>
            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5" data-testid="pb-airlines">
              {AIRLINES.map((a) => {
                const v = airlineVerdict(a, wh);
                return (
                  <li key={a.id} className="text-sm font-light text-(--text)" data-verdict={v}>
                    {ja ? a.ja : a.zh}{" "}
                    <span className={`font-mono text-[13px] ${VERDICT_MARK[v].cls}`}>
                      {VERDICT_MARK[v].sym} {ja ? VERDICT_MARK[v].ja : VERDICT_MARK[v].zh}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>

      <section id="pb-inputs" aria-labelledby="pb-input" className="space-y-4">
        <h2 id="pb-input" className="text-base font-normal text-(--text) tracking-wide">
          {t("你的行動電源", "お手持ちのモバイルバッテリー")}
        </h2>
        <div className="flex gap-1" role="group" aria-label={t("輸入方式", "入力方法")}>
          {[
            { id: "mah" as const, label: t("用 mAh 算", "mAhから計算") },
            { id: "wh" as const, label: t("直接輸入 Wh", "Whを直接入力") },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              aria-pressed={mode === m.id}
              onClick={() => {
                setMode(m.id);
                sync({ mode: m.id });
              }}
              className={`${chip} ${mode === m.id ? "border-(--accent) text-(--accent)" : "border-(--border) text-(--muted)"}`}
            >
              {m.label}
            </button>
          ))}
        </div>
        {mode === "mah" ? (
          <>
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <NumField id="pb-mah" label={t("容量（標示的 mAh）", "容量（表示のmAh）")} value={mah} onChange={(n) => { setMah(n); sync({ mah: n }); }} unit="mAh" max={1_000_000} />
              <NumField
                id="pb-volt"
                label={t("電壓（沒寫用 3.7）", "電圧（なければ3.7）")}
                value={volt}
                onChange={(n) => { setVolt(n); sync({ volt: n }); }}
                unit="V"
                max={100}
              />
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label={t("常見容量", "よくある容量")}>
              {PRESETS.map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={mah === n}
                  onClick={() => {
                    setMah(n);
                    sync({ mah: n });
                  }}
                  className={`${chip} font-mono ${mah === n ? "border-(--accent) text-(--accent)" : "border-(--border) text-(--muted)"}`}
                >
                  {n.toLocaleString("en-US")} mAh
                </button>
              ))}
            </div>
            <p className="text-xs text-(--muted) font-light leading-relaxed text-pretty">
              {t("算法：mAh ÷ 1000 × 電壓 ＝ Wh。電池標示的 Wh 比自己算的準，有標 Wh 就用標示的。", "計算式：mAh÷1000×電圧＝Wh。本体にWhの表示があればそちらを優先してください。")}
            </p>
          </>
        ) : (
          <div className="max-w-xs">
            <NumField id="pb-whin" label={t("標示的 Wh", "表示のWh")} value={whIn} onChange={(n) => { setWhIn(n); sync({ whIn: n }); }} unit="Wh" max={100_000} />
          </div>
        )}
        <div className="flex items-center justify-between gap-3 min-w-0">
          <span className="text-sm font-light text-(--text) min-w-0">{t("總共要帶幾顆", "合計で何個持っていく？")}</span>
          <div className="flex shrink-0 items-center gap-1" role="group" aria-label={t("顆數", "個数")}>
            <button type="button" className={btn} onClick={() => { const n = Math.max(1, qty - 1); setQty(n); sync({ qty: n }); }} disabled={qty <= 1} aria-label={t("顆數 −1", "個数 −1")}>
              −
            </button>
            <output className="min-w-14 text-center font-mono text-sm tabular-nums" aria-live="polite">
              {qty}
              <span className="text-[11px] text-(--muted)"> {t("顆", "個")}</span>
            </output>
            <button type="button" className={btn} onClick={() => { const n = Math.min(10, qty + 1); setQty(n); sync({ qty: n }); }} disabled={qty >= 10} aria-label={t("顆數 +1", "個数 +1")}>
              +
            </button>
          </div>
        </div>
      </section>
      {/* 手機上輸入在結論下面：改 mAh、顆數時結論捲出畫面，底部浮一行（還沒動過時預設答案就在第一屏，不浮） */}
      <AnswerBar
        name="pb"
        targetId="pb-result"
        watchId="pb-inputs"
        armed={touched}
        tone="text"
        label={t("你的行動電源", "お手持ちのモバイルバッテリー")}
        value={findings.length ? `${MARK[overall].sym} ${fmtWh(wh)} Wh · ${ja ? MARK[overall].ja : MARK[overall].zh}` : t("還沒輸入容量", "未入力")}
        valueClass={findings.length ? MARK[overall].cls : "text-(--muted)"}
        spoken={findings.length ? `${fmtWh(wh)} Wh：${headline}` : headline}
        go={t("看結果", "結果を見る")}
      />
    </div>
  );
}
