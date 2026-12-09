"use client";

import { useState } from "react";
import { toJapaneseKanji } from "@/features/kanji-jp/lib/kanji-jp";
import type { Locale } from "@/shared/i18n/config";
import KanjiLookup from "@/features/kanji-jp/components/KanjiLookup";

// 繁體字 → 日文漢字對照（TODO J7）。全部在瀏覽器算
export default function KanjiJp({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const [text, setText] = useState("學習發展・國際機場・鐵道");
  const chars = toJapaneseKanji(text.slice(0, 500));
  const changed = chars.filter((c) => c.changed);
  const [copied, setCopied] = useState<"idle" | "ok" | "fail">("idle");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(chars.map((c) => c.jp).join(""));
      setCopied("ok");
    } catch {
      setCopied("fail"); // 非 https、被瀏覽器擋
    }
    setTimeout(() => setCopied("idle"), 1600);
  };
  const unique = [...new Map(changed.map((c) => [c.ch, c.jp])).entries()];

  return (
    <div className="space-y-10">
      <KanjiLookup locale={locale} />
      <h2 className="text-base font-normal text-(--text) tracking-wide">{en ? "Convert a whole passage" : "整段文字一次換"}</h2>
      <label className="flex flex-col gap-2 text-[11px] text-(--muted) font-mono tracking-wide">
        {en ? "Enter Traditional Chinese (up to 500 characters)" : "輸入繁體中文（最多 500 字）"}
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          onFocus={(e) => e.currentTarget.select()}
          lang="zh-Hant"
          className="bg-transparent border border-(--field-border) rounded-sm px-3 py-2 text-base text-(--text) font-sans focus:outline-hidden focus:border-(--accent)"
        />
      </label>
      <div>
        <div className="mb-2 flex items-center justify-between gap-3">
          <p className="text-[11px] text-(--muted) font-mono tracking-wide">{en ? "Japanese forms (highlighted characters are different)" : "日文寫法（標色的是不一樣的字）"}</p>
          <button
            type="button"
            onClick={() => void copy()}
            className="shrink-0 px-3 py-1 min-h-11 sm:min-h-0 text-[11px] font-mono rounded-sm border border-(--border) text-(--muted) hover:text-(--accent) hover:border-(--accent) transition-colors"
          >
            <span aria-live="polite">{copied === "ok" ? (en ? "Copied" : "已複製") : copied === "fail" ? (en ? "Copy failed" : "複製失敗") : en ? "Copy" : "複製"}</span>
          </button>
        </div>
        <p lang="ja" className="text-2xl font-serif leading-relaxed break-all">
          {chars.map((c, i) =>
            c.changed ? (
              <mark key={i} className="bg-(--accent-lt) text-(--accent) rounded-sm px-0.5 -mx-0.5">
                {c.jp}
              </mark>
            ) : (
              <span key={i}>{c.jp}</span>
            ),
          )}
        </p>
      </div>
      {unique.length > 0 && (
        <ul className="flex flex-wrap gap-3">
          {unique.map(([tw, jp]) => (
            <li key={tw} className="border border-(--border) rounded-sm px-3 py-2 text-lg font-serif">
              <span lang="zh-Hant">{tw}</span> <span className="text-(--muted) text-sm">→</span> <span lang="ja" className="text-(--accent)">{jp}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
