"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import type { Locale } from "@/lib/i18n/config";
import { contrastRatio, formatRatio, grade, parseColor, suggestForeground, toHex } from "@/lib/tools/contrast";

// WCAG 對比度檢查：兩個顏色、對比度、AA／AAA 過不過、建議的前景色。全部在瀏覽器算（lib/tools/contrast.ts）；網址 ?fg=2d5a8e&bg=fafaf8 可以分享
const PRESETS = [
  { label: "本站淺色：強調色", fg: "#2d5a8e", bg: "#fafaf8" },
  { label: "本站淺色：次要文字", fg: "#6b6b6b", bg: "#fafaf8" },
  { label: "本站深色：強調色", fg: "#6295cc", bg: "#0f0f0d" },
  { label: "白底 #777 灰字", fg: "#777777", bg: "#ffffff" },
];
const PRESET_EN = ["This site, light: accent", "This site, light: secondary text", "This site, dark: accent", "#777 gray text on white"];
const strip = (s: string) => s.replace(/^#/, "");
const field = "w-28 bg-transparent border border-(--border) rounded-sm px-3 py-2 text-lg text-(--text) font-mono focus:outline-none focus:border-(--accent)";
const chip = (on: boolean) => `px-3 py-1.5 text-xs border rounded-sm transition-colors ${on ? "border-(--accent) text-(--accent)" : "border-(--border) text-(--muted) hover:text-(--accent)"}`;

function Picker({ id, label, value, onChange, en }: { id: string; label: string; value: string; onChange: (v: string) => void; en: boolean }) {
  const rgb = parseColor(value);
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-[11px] text-(--muted) font-mono tracking-wide">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={en ? `${label} (color picker)` : `${label}（色盤）`}
          value={rgb ? toHex(rgb) : "#000000"}
          onChange={(e) => onChange(e.target.value)}
          className="size-11 shrink-0 cursor-pointer rounded-sm border border-(--border) bg-transparent p-0.5"
        />
        <input id={id} value={value} onChange={(e) => onChange(e.target.value.slice(0, 24))} spellCheck={false} autoComplete="off" aria-invalid={!rgb} className={field} />
      </div>
      {!rgb && <p className="text-xs font-light text-(--warn)">{en ? "Can't read that color (try #2d5a8e, #fff or rgb(45, 90, 142))" : "看不懂這個顏色（寫成 #2d5a8e、#fff 或 rgb(45, 90, 142)）"}</p>}
    </div>
  );
}

function Row({ label, need, pass, en }: { label: string; need: string; pass: boolean; en: boolean }) {
  return (
    <li className="flex items-baseline gap-4 py-2.5">
      <span className={`w-14 shrink-0 text-sm font-mono ${pass ? "text-(--accent)" : "text-(--warn)"}`}>{pass ? (en ? "✓ Pass" : "✓ 通過") : en ? "✕ Fail" : "✕ 不過"}</span>
      <span className="text-sm font-light text-(--text)">{label}</span>
      <span className="text-[11px] text-(--muted) font-mono">{en ? "needs" : "需要"} {need}</span>
    </li>
  );
}

export default function ContrastChecker({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const params = useSearchParams();
  const [fg, setFg] = useState(() => "#" + strip(params.get("fg") ?? "2d5a8e").slice(0, 20));
  const [bg, setBg] = useState(() => "#" + strip(params.get("bg") ?? "fafaf8").slice(0, 20));
  const sync = (f: string, b: string) => history.replaceState(null, "", `?fg=${encodeURIComponent(strip(f))}&bg=${encodeURIComponent(strip(b))}`);
  const setBoth = (f: string, b: string) => {
    setFg(f);
    setBg(b);
    sync(f, b);
  };

  const a = parseColor(fg);
  const b = parseColor(bg);
  const ratio = a && b ? contrastRatio(a, b) : null;
  const g = ratio ? grade(ratio) : null;
  const fix = a && b && g && !g.normalAA ? suggestForeground(a, b, 4.5) : null;
  const fixAAA = a && b && g && !g.normalAAA ? suggestForeground(a, b, 7) : null;

  return (
    <div className="space-y-10 min-h-[480px]">
      <div className="flex flex-wrap gap-2" role="group" aria-label={en ? "Examples" : "範例"}>
        {PRESETS.map((p, pi) => (
          <button key={p.label} type="button" aria-pressed={fg === p.fg && bg === p.bg} onClick={() => setBoth(p.fg, p.bg)} className={chip(fg === p.fg && bg === p.bg)}>
            {en ? PRESET_EN[pi] : p.label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-start gap-6">
        <Picker id="ct-fg" label={en ? "Text (foreground) color" : "文字（前景）色"} en={en} value={fg} onChange={(v) => setBoth(v, bg)} />
        <button type="button" aria-label={en ? "Swap foreground and background" : "對調前景跟背景"} onClick={() => setBoth(bg, fg)} className="mt-6 size-10 text-lg text-(--muted) hover:text-(--accent) border border-(--border) rounded-sm transition-colors">
          ⇄
        </button>
        <Picker id="ct-bg" label={en ? "Background color" : "背景色"} en={en} value={bg} onChange={(v) => setBoth(fg, v)} />
      </div>

      {a && b && ratio !== null && g ? (
        <div className="space-y-8" aria-live="polite">
          <div className="flex flex-wrap items-center gap-6">
            <div className="rounded-sm border border-(--border) px-8 py-6 min-w-56" style={{ background: toHex(b), color: toHex(a) }}>
              <p className="text-2xl font-light">{en ? "Large Aa" : "大字 Aa 日本語"}</p>
              <p className="text-sm mt-1">{en ? "Body text: The quick brown fox" : "一般文字 The quick brown fox"}</p>
            </div>
            <p className="text-5xl font-light text-(--text) font-mono">
              {formatRatio(ratio)}
              <span className="text-2xl text-(--muted)"> : 1</span>
            </p>
          </div>

          <ul className="divide-y divide-(--border) border-y border-(--border)">
            <Row en={en} label={en ? "Normal text AA" : "一般文字 AA"} need="4.5" pass={g.normalAA} />
            <Row en={en} label={en ? "Normal text AAA" : "一般文字 AAA"} need="7" pass={g.normalAAA} />
            <Row en={en} label={en ? "Large text AA (24px+, or 18.66px+ bold)" : "大字 AA（24px 以上，或 18.66px 以上粗體）"} need="3" pass={g.largeAA} />
            <Row en={en} label={en ? "Large text AAA" : "大字 AAA"} need="4.5" pass={g.largeAAA} />
            <Row en={en} label={en ? "UI components, icons, borders AA" : "介面元件、圖示、框線 AA"} need="3" pass={g.uiAA} />
          </ul>

          {(fix || fixAAA) && (
            <div className="space-y-2">
              <p className="text-[11px] text-(--muted) font-mono tracking-wide">{en ? "Suggestion (lightness of the text color only; hue and saturation unchanged)" : "建議（只調文字色的亮度，色相、飽和度不變）"}</p>
              <div className="flex flex-wrap gap-2">
                {[
                  fix && { label: en ? "to AA 4.5" : "到 AA 4.5", c: fix },
                  fixAAA && { label: en ? "to AAA 7" : "到 AAA 7", c: fixAAA },
                ]
                  .filter((x): x is { label: string; c: NonNullable<typeof fix> } => !!x)
                  .map(({ label, c }) => (
                    <button key={label} type="button" onClick={() => setBoth(toHex(c), bg)} className="flex items-center gap-2 px-3 py-1.5 text-xs border border-(--border) rounded-sm text-(--text) hover:border-(--accent) transition-colors">
                      <span className="size-4 rounded-sm border border-(--border)" style={{ background: toHex(c) }} aria-hidden="true" />
                      <span className="font-mono">{toHex(c)}</span>
                      <span className="text-(--muted)">{label}{en ? " (" : "（"}{formatRatio(contrastRatio(c, b))}{en ? ")" : "）"}</span>
                    </button>
                  ))}
              </div>
            </div>
          )}
          {!g.normalAA && !fix && <p className="text-sm font-light text-(--muted)">{en ? "Adjusting only the text lightness can't reach AA; change the background too." : "只調文字色的亮度達不到 AA，要連背景色一起改。"}</p>}
        </div>
      ) : (
        <p className="text-sm font-light text-(--muted)">{en ? "Enter two valid colors to calculate." : "兩個顏色都填對就會算。"}</p>
      )}
    </div>
  );
}
