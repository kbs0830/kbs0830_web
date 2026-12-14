"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import type { Locale } from "@/shared/i18n/config";
import { MODEL_PRESETS, QUANTS, VRAM_TIERS, estimateVram, fitVerdict } from "@/features/vram/lib/vram";

// 顯存估算（TODO J10）。全部在瀏覽器算，不送資料
const VRAMS = VRAM_TIERS.map((t) => t.gb);
const CONTEXTS = [2048, 4096, 8192, 16384, 32768];
const VERDICT = {
  fits: { text: "跑得動", warn: false },
  tight: { text: "剛好塞得下（context 再長就不夠）", warn: false },
  offload: { text: "塞不下，要分一部分到記憶體（會慢很多）", warn: true },
  no: { text: "跑不動", warn: true },
} as const;
const VERDICT_EN = {
  fits: { text: "Fits", warn: false },
  tight: { text: "Just fits (a longer context won't)", warn: false },
  offload: { text: "Doesn't fit; part must spill into system RAM (much slower)", warn: true },
  no: { text: "Won't run", warn: true },
} as const;

export default function VramCalc({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const params = useSearchParams();
  const [vram, setVram] = useState(() => {
    const g = Number(params.get("gb"));
    return VRAMS.includes(g) ? g : 8;
  });
  const [quant, setQuant] = useState<string>(() => {
    const q = params.get("q");
    return QUANTS.find((x) => x.id === q)?.id ?? "q4_k_m";
  });
  const [ctx, setCtx] = useState(() => {
    const c = Number(params.get("ctx")) * 1024;
    return CONTEXTS.includes(c) ? c : 8192;
  });
  // 設定進網址（?gb=24&q=fp16&ctx=32），分享、書籤、重新整理都還原；預設值不寫，其他參數（例如 tab）保留
  const sync = (key: string, value: string | number, def: string | number) => {
    const p = new URLSearchParams(location.search);
    if (String(value) === String(def)) p.delete(key);
    else p.set(key, String(value));
    const s = p.toString();
    history.replaceState(null, "", `${location.pathname}${s ? `?${s}` : ""}${location.hash}`);
  };
  const cards = VRAM_TIERS.find((t) => t.gb === vram)?.cards ?? [];
  const bits = QUANTS.find((q) => q.id === quant)!.bits;
  const seg = (on: boolean) =>
    `min-h-11 min-w-11 px-2 text-xs font-mono sm:min-h-0 sm:py-1.5 border -ml-px first:ml-0 first:rounded-l-sm last:rounded-r-sm transition-colors ${on ? "border-(--accent) text-(--accent) relative" : "border-(--border) text-(--muted) hover:text-(--accent)"}`;
  // 一句結論（2026-12-03 UX 包 G）：目前這組設定下，六個模型裡最大、能完整放進顯存的是哪一個
  const sized = MODEL_PRESETS.map((m) => ({ m, v: fitVerdict(estimateVram(m, bits, ctx).total, vram) }));
  const best = sized.filter((x) => x.v === "fits" || x.v === "tight").toSorted((a, b) => b.m.paramsB - a.m.paramsB)[0];
  const quantName = QUANTS.find((q) => q.id === quant)!.name;
  const setup = en ? `${vram} GB, ${quantName}, ${ctx / 1024}K context` : `${vram} GB 顯存、${quantName}、${ctx / 1024}K context`;
  const headline = best
    ? en
      ? `${setup}: the largest of these models that fits entirely in VRAM is ${best.m.name}${best.v === "tight" ? " (just barely)" : ""}.`
      : `${setup}：這幾個模型裡，最大能完整放進顯存的是 ${best.m.name}${best.v === "tight" ? "（剛好塞滿）" : ""}。`
    : en
      ? `${setup}: even the smallest of these doesn't fit in VRAM. Use a lower quantization, a shorter context or a bigger card.`
      : `${setup}：連最小的模型都放不進顯存，要降量化、縮 context，或換大一點的顯卡。`;
  const group = <T,>(label: string, items: readonly T[], cur: T, set: (v: T) => void, show: (v: T) => string) => (
    <fieldset>
      <legend className="text-[11px] text-(--muted) font-mono tracking-wide mb-2">{label}</legend>
      <div className="flex flex-wrap">
        {items.map((v) => (
          <button key={String(v)} type="button" aria-pressed={v === cur} className={seg(v === cur)} onClick={() => set(v)}>
            {show(v)}
          </button>
        ))}
      </div>
    </fieldset>
  );

  return (
    <div className="space-y-6">
      <p className="text-lg font-light text-(--text) leading-relaxed text-pretty" aria-live="polite">
        {headline}
      </p>
      <div className="space-y-2">
        {group(en ? "GPU VRAM" : "顯卡顯存", VRAMS, vram, (v) => { setVram(v); sync("gb", v, 8); }, (v) => `${v} GB`)}
        <p className="text-[11px] text-(--muted) font-light" data-testid="vram-cards">
          {cards.length ? `${vram} GB: ${cards.join(", ")}` : en ? `${vram} GB: older and entry-level cards` : `${vram} GB：舊卡與入門卡`}
        </p>
      </div>
      {group(en ? "Quantization" : "量化", QUANTS.map((q) => q.id), quant, (v) => { setQuant(v); sync("q", v, "q4_k_m"); }, (id) => QUANTS.find((q) => q.id === id)!.name)}
      {group(en ? "Context length" : "Context 長度", CONTEXTS, ctx, (v) => { setCtx(v); sync("ctx", v / 1024, 8); }, (v) => `${v / 1024}K`)}

      <table className="w-full text-sm font-light mt-8">
        <thead>
          <tr className="text-left text-[11px] text-(--muted) font-mono tracking-wide border-b border-(--border)">
            <th className="py-2 font-normal">{en ? "Model" : "模型"}</th>
            <th className="py-2 pl-3 font-normal text-right">{en ? "Weights GB" : "權重 GB"}</th>
            <th className="py-2 pl-3 font-normal text-right">KV cache</th>
            <th className="py-2 pl-3 font-normal text-right">{en ? "Total" : "合計"}</th>
            <th className="py-2 font-normal pl-4">{en ? "Verdict" : "結果"}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-(--border)">
          {MODEL_PRESETS.map((m) => {
            const e = estimateVram(m, bits, ctx);
            const v = (en ? VERDICT_EN : VERDICT)[fitVerdict(e.total, vram)];
            return (
              <tr key={m.id}>
                <td className="py-2.5">
                  <a href={m.card} target="_blank" rel="noopener noreferrer" className="text-(--accent) underline-offset-4 hover:underline">
                    {m.name}
                  </a>
                </td>
                <td className="py-2.5 pl-3 text-right font-mono text-xs">{e.weights.toFixed(1)}</td>
                <td className="py-2.5 pl-3 text-right font-mono text-xs">{e.kvCache.toFixed(1)}</td>
                <td className="py-2.5 pl-3 text-right font-mono text-xs">{e.total.toFixed(1)}</td>
                <td className={`py-2.5 pl-4 text-[13px] ${v.warn ? "text-(--warn)" : "text-(--text)"}`}>{v.text}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="text-[11px] text-(--muted) font-light leading-relaxed">
        {en ? "Total = weights + KV cache + about 0.8 GB runtime overhead (not shown as its own column)." : "合計 = 權重 + KV cache + 執行時額外開銷約 0.8 GB（沒有獨立欄位），所以前兩欄相加會比合計少 0.8。"}
      </p>
    </div>
  );
}
