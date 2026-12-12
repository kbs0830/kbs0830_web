"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { TATAMI, convertArea, rentPerArea, type AreaUnit, type TatamiId } from "@/features/area/lib/area";
import { nf } from "@/shared/format";
import type { Locale } from "@/shared/i18n/config";

// 坪・畳・㎡ 換算＋每坪租金。全部在瀏覽器算；網址 ?v=6&u=tatami 可以分享
const UNITS: { id: AreaUnit; label: string }[] = [
  { id: "sqm", label: "平方公尺（㎡）" },
  { id: "tsubo", label: "坪" },
  { id: "tatami", label: "畳（日本榻榻米）" },
  { id: "sqft", label: "平方呎（ft²）" },
];
// 看房常見的大小，一鍵帶入（單位跟著換）
const QUICK: { label: string; v: string; u: AreaUnit }[] = [
  { label: "4.5畳（小套房）", v: "4.5", u: "tatami" },
  { label: "6畳", v: "6", u: "tatami" },
  { label: "8畳", v: "8", u: "tatami" },
  { label: "10坪", v: "10", u: "tsubo" },
  { label: "20坪", v: "20", u: "tsubo" },
  { label: "25㎡（1K）", v: "25", u: "sqm" },
];
const UNITS_EN: Record<AreaUnit, string> = { sqm: "Square meters (m²)", tsubo: "Tsubo", tatami: "Tatami (jō, Japanese mat)", sqft: "Square feet (ft²)" };
const QUICK_EN = ["4.5 tatami (small studio)", "6 tatami", "8 tatami", "10 tsubo", "20 tsubo", "25 m² (1K)"];
const fmt = (n: number) => (n >= 100 ? nf.format(Math.round(n)) : n.toFixed(2).replace(/\.?0+$/, ""));
const field = "bg-transparent border border-(--border) rounded-sm px-3 py-2 text-lg text-(--text) font-mono focus:outline-hidden focus:border-(--accent)";
// min-w-0 max-w-full（2026-11-30）：「1 畳等於」的選項字很長，select 的原始寬度在 320px 會把整頁撐寬；欄位最多跟容器一樣寬。
// select 加 break-keep＋選項裡數字跟 ㎡ 用 U+2060 黏住：base-select（globals.css）會讓選到的字換行，要斷在「（」前面，不要變成「1.62」／「㎡）」
const lbl = "flex flex-col gap-2 min-w-0 max-w-full text-[11px] text-(--muted) font-mono tracking-wide";

export default function AreaConverter({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const p = useSearchParams();
  const [v, setV] = useState(() => p.get("v")?.replace(/[^\d.]/g, "").slice(0, 8) || "6");
  const [unit, setUnit] = useState<AreaUnit>(() => UNITS.find((u) => u.id === p.get("u"))?.id ?? "tatami");
  const [tatami, setTatami] = useState<TatamiId>(() => TATAMI.find((t) => t.id === p.get("t"))?.id ?? "ad");
  const [rent, setRent] = useState("");

  const sync = (n: { v?: string; u?: AreaUnit; t?: TatamiId }) =>
    history.replaceState(null, "", `?${new URLSearchParams({ v, u: unit, t: tatami, ...n })}${location.hash}`);

  const r = convertArea(Number(v), unit, tatami);
  const per = r ? rentPerArea(Number(rent), r.sqm) : null;
  const jo = TATAMI.find((t) => t.id === tatami)!;

  const pick = (q: (typeof QUICK)[number]) => {
    setV(q.v);
    setUnit(q.u);
    sync({ v: q.v, u: q.u });
  };

  return (
    <div className="space-y-5 sm:space-y-8 min-h-[360px]">
      <div className="flex flex-wrap gap-2" role="group" aria-label={en ? "Common sizes" : "常見大小"}>
        {QUICK.map((q, qi) => {
          const on = v === q.v && unit === q.u;
          return (
            <button
              key={q.label}
              type="button"
              aria-pressed={on}
              onClick={() => pick(q)}
              className={`px-3 py-1.5 text-xs border rounded-sm transition-colors ${on ? "border-(--accent) text-(--accent)" : "border-(--border) text-(--muted) hover:text-(--accent)"}`}
            >
              {en ? QUICK_EN[qi] : q.label}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-6 max-sm:gap-y-4 items-end">
        {/* 手機：數字＋單位併一列讓答案進第一屏；sm 以上 contents 拆掉外層，版面跟原本一樣 */}
        <div className="flex gap-3 w-full min-w-0 items-end sm:contents">
        <label className={lbl}>
          {en ? "Number" : "數字"}
          <input
            inputMode="decimal"
            value={v}
            onChange={(e) => {
              const x = e.target.value.replace(/[^\d.]/g, "").slice(0, 8);
              setV(x);
              sync({ v: x });
            }}
            className={`${field} w-28 sm:w-32 max-sm:min-h-11`}
          />
        </label>
        <label className={`${lbl} max-sm:flex-1`}>
          {en ? "Unit" : "單位"}
          <select
            value={unit}
            onChange={(e) => {
              setUnit(e.target.value as AreaUnit);
              sync({ u: e.target.value as AreaUnit });
            }}
            className={`${field} text-base break-keep max-sm:min-h-11`}
          >
            {UNITS.map((u) => (
              <option key={u.id} value={u.id}>
                {en ? UNITS_EN[u.id] : u.label}
              </option>
            ))}
          </select>
        </label>
        </div>
        <label className={lbl}>
          {en ? "1 tatami equals" : "1 畳等於"}
          <select
            value={tatami}
            onChange={(e) => {
              setTatami(e.target.value as TatamiId);
              sync({ t: e.target.value as TatamiId });
            }}
            className={`${field} text-base break-keep`}
          >
            {TATAMI.map((t) => (
              <option key={t.id} value={t.id}>
                {/* 數字跟 ㎡ 中間插 U+2060（看不見的不斷行字元）：break-keep 擋不住瀏覽器在「1.62」跟「㎡」之間斷行 */}
                {en ? t.labelEn : t.label.replace(/(\d)㎡/g, "$1⁠㎡")}
              </option>
            ))}
          </select>
        </label>
      </div>

      {r ? (
        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-(--border) border border-(--border) rounded-sm overflow-hidden">
          {[
            en ? [`${fmt(r.sqm)} m²`, "Square meters"] : [`${fmt(r.sqm)} ㎡`, "平方公尺"],
            en ? [`${fmt(r.tsubo)} tsubo`, "Tsubo"] : [`${fmt(r.tsubo)} 坪`, "坪"],
            en
              ? [`${fmt(r.tatami)} tatami`, `Tatami (1 tatami ≈ ${jo.sqm.toFixed(2)} m²)`]
              : [`${fmt(r.tatami)} 畳`, `畳（1 畳 ≈ ${jo.sqm.toFixed(2)}㎡）`],
            en ? [`${fmt(r.sqft)} ft²`, "Square feet"] : [`${fmt(r.sqft)} ft²`, "平方呎"],
          ].map(([val, l]) => (
            <div key={l} className="bg-(--bg) px-4 py-4 flex flex-col-reverse">
              <dt className="text-[11px] text-(--muted) font-mono tracking-wide">{l}</dt>
              <dd className="text-xl font-light text-(--text) font-mono mb-1">{val}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="text-sm font-light text-(--muted)">{en ? "Enter a number above 0 to convert." : "輸入大於 0 的數字就會換算。"}</p>
      )}

      <div className="space-y-3 pt-2">
        <label className={lbl}>
          {en ? "Want rent per tsubo too? Enter monthly rent (any currency)" : "想順便算每坪租金？填月租（不分幣別）"}
          <input inputMode="numeric" value={rent} onChange={(e) => setRent(e.target.value.replace(/\D/g, "").slice(0, 9))} placeholder={en ? "e.g. 68000" : "例如 68000"} className={`${field} w-40`} />
        </label>
        {per && (
          <p className="text-sm font-light text-(--text)">
            {en
              ? `${nf.format(Math.round(per.perSqm))} per m² per month, ${nf.format(Math.round(per.perTsubo))} per tsubo per month.`
              : `每 ㎡ ${nf.format(Math.round(per.perSqm))}／月，每坪 ${nf.format(Math.round(per.perTsubo))}／月。`}
          </p>
        )}
      </div>
    </div>
  );
}
