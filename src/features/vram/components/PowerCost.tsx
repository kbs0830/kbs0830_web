"use client";

import { useState } from "react";
import { POWER_RANGES, breakEvenMonths, clampField, powerCost, type FieldNote } from "@/features/vram/lib/power-cost";
import { nf } from "@/shared/format";
import type { Locale } from "@/shared/i18n/config";

// 家裡電腦架站的電費（TODO J11）。全部在瀏覽器算
const fmtNum = (n: number) => nf.format(n);
const noteText = (note: Exclude<FieldNote, null>, v: number, en: boolean) =>
  note === "high"
    ? en ? `Maximum is ${fmtNum(v)}; calculated with ${fmtNum(v)}.` : `上限是 ${fmtNum(v)}，目前以 ${fmtNum(v)} 計算。`
    : note === "low"
      ? en ? `Minimum is ${fmtNum(v)}; calculated with ${fmtNum(v)}.` : `下限是 ${fmtNum(v)}，目前以 ${fmtNum(v)} 計算。`
      : en ? `Not a number; calculated with ${fmtNum(v)}.` : `不是有效數字，目前以 ${fmtNum(v)} 計算。`;

// 常見機器「平常有在跑東西」的平均耗電（2026-11-29 加，概略值；閒置會低很多、滿載會高很多）
const PRESETS = [
  { label: "樹莓派", en: "Raspberry Pi", watts: 5 },
  { label: "迷你主機", en: "Mini PC", watts: 15 },
  { label: "筆電", en: "Laptop", watts: 30 },
  { label: "一般桌機", en: "Desktop PC", watts: 80 },
  { label: "獨顯桌機", en: "Desktop with GPU", watts: 150 },
];

export default function PowerCost({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const [watts, setWatts] = useState("80");
  const [hours, setHours] = useState("24");
  const [price, setPrice] = useState("3.5");
  const [vps, setVps] = useState("300");
  const [hw, setHw] = useState("0");
  const W = clampField(watts, POWER_RANGES.watts);
  const H = clampField(hours, POWER_RANGES.hours);
  const P = clampField(price, POWER_RANGES.price);
  const V = clampField(vps, POWER_RANGES.vps);
  const HW = clampField(hw, POWER_RANGES.hw);
  const r = powerCost(W.value, H.value, P.value);
  const months = r ? breakEvenMonths(HW.value, r.perMonth, V.value) : null;
  const vpsSaving = r ? V.value - r.perMonth : 0;

  const field = (label: string, value: string, set: (v: string) => void, hint: string, c: { value: number; note: FieldNote }, id: string) => (
    <label className="flex flex-col gap-2 text-[11px] text-(--muted) font-mono tracking-wide">
      {label}
      <input
        inputMode="decimal"
        aria-invalid={c.note === "high" || c.note === "low" ? true : undefined}
        aria-describedby={`${id}-note`}
        value={value}
        onChange={(e) => set(e.target.value.replace(/[^\d.]/g, "").slice(0, 8))}
        className="w-32 bg-transparent border border-(--field-border) rounded-sm px-3 py-2 text-lg text-(--text) font-mono focus:outline-hidden focus:border-(--accent)"
      />
      <span className="font-sans font-light">{hint}</span>
      <span id={`${id}-note`} role="status" className={c.note ? "font-sans font-light text-(--warn)" : "sr-only"}>
        {c.note ? noteText(c.note, c.value, en) : ""}
      </span>
    </label>
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2">
        <p className="text-[11px] text-(--muted) font-mono tracking-wide">{en ? "Not sure how much it draws? Start with a typical machine (rough values; measure with a plug-in power meter)" : "不知道耗電？先套一個常見的（大概值，實際請用插座電表量）"}</p>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              aria-pressed={watts === String(p.watts)}
              onClick={() => setWatts(String(p.watts))}
              className={`px-3 py-1.5 text-xs border rounded-sm transition-colors ${watts === String(p.watts) ? "border-(--accent) text-(--accent)" : "border-(--border) text-(--muted) hover:text-(--accent)"}`}
            >
              {en ? p.en : p.label} {p.watts}W
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap gap-6">
        {field(en ? "Average power (W)" : "平均耗電（W）", watts, setWatts, en ? "Most accurate with a plug-in meter" : "插座電表量最準", W, "watts")}
        {field(en ? "Hours on per day" : "每天開幾小時", hours, setHours, en ? "A server is usually 24" : "架站通常 24", H, "hours")}
        {field(en ? "Price per kWh (NT$)" : "每度電價（元）", price, setPrice, en ? "Bill total ÷ kWh used" : "帳單總金額 ÷ 度數", P, "price")}
      </div>
      {r && (
        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-(--border) border border-(--border) rounded-sm overflow-hidden">
          {[
            [en ? `${nf.format(Math.round(r.kwhPerMonth))} kWh` : `${nf.format(Math.round(r.kwhPerMonth))} 度`, en ? "Monthly usage" : "每月用電"],
            [`NT$${nf.format(Math.round(r.perMonth))}`, en ? "Monthly cost" : "每月電費"],
            [en ? `${nf.format(Math.round(r.kwhPerYear))} kWh` : `${nf.format(Math.round(r.kwhPerYear))} 度`, en ? "Yearly usage" : "每年用電"],
            [`NT$${nf.format(Math.round(r.perYear))}`, en ? "Yearly cost" : "每年電費"],
          ].map(([v, l]) => (
            <div key={l} className="bg-(--bg) px-4 py-4 flex flex-col-reverse">
              <dt className="text-[11px] text-(--muted) font-mono tracking-wide">{l}</dt>
              <dd className="text-xl font-light text-(--text) font-mono mb-1">{v}</dd>
            </div>
          ))}
        </dl>
      )}
      {r && (
        <p className="-mt-4 text-[11px] text-(--muted) font-light leading-relaxed">
          {en ? "A month is counted as 30 days and a year as 12 months (360 days); each figure is rounded on its own, so monthly × 12 can differ from the yearly figure by a unit or two." : "每月以 30 天計、每年以 12 個月（360 天）計；各數字分別四捨五入，所以每月 × 12 可能跟每年差 1～2 度。"}
        </p>
      )}
      <div className="flex flex-wrap gap-6 pt-2">
        {field(en ? "VPS rent per month (NT$)" : "VPS 月租（元）", vps, setVps, en ? "A cloud server of similar spec" : "同等規格的雲端主機", V, "vps")}
        {field(en ? "Hardware cost (NT$)" : "硬體另外花了（元）", hw, setHw, en ? "Enter 0 if you already own the computer" : "電腦本來就有就填 0", HW, "hw")}
      </div>
      {r && (
        <p className="text-sm font-light text-(--text) leading-relaxed">
          {en
            ? months === null
              ? "The electricity costs more than the VPS rent: on money alone, renting a VPS is cheaper."
              : months === 0
                ? `You save NT$${nf.format(Math.round(vpsSaving))} a month compared with renting a VPS.`
                : `You save NT$${nf.format(Math.round(vpsSaving))} a month, so the hardware pays for itself in about ${months} ${months === 1 ? "month" : "months"}.`
            : months === null
              ? "電費比 VPS 月租還貴：單看錢的話租 VPS 比較划算。"
              : months === 0
                ? `每個月比租 VPS 省 NT$${nf.format(Math.round(vpsSaving))}。`
                : `每個月省 NT$${nf.format(Math.round(vpsSaving))}，大約 ${months} 個月把硬體錢省回來。`}
        </p>
      )}
    </div>
  );
}
