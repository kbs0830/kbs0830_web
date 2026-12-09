"use client";

import { useRef, useState } from "react";
import type { Locale } from "@/shared/i18n/config";

// 工具結果的「複製」按鈕（2026-12-02，租屋費用／羅馬字／排程 XML 共用）：手機觸控目標 44px。
// 複製失敗（非 https、被瀏覽器擋）會寫「複製失敗」，不假裝成功。
const T = {
  "zh-Hant": { copy: "複製", done: "已複製", failed: "複製失敗" },
  en: { copy: "Copy", done: "Copied", failed: "Copy failed" },
  ja: { copy: "コピー", done: "コピーしました", failed: "コピーできません" },
} as const;

export default function CopyText({ text, locale = "zh-Hant", label, ariaLabel, className = "" }: { text: string; locale?: Locale; label?: string; ariaLabel?: string; className?: string }) {
  const t = T[locale];
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState("done");
    } catch {
      setState("failed");
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), 1600);
  };
  return (
    <button
      type="button"
      onClick={() => void copy()}
      aria-label={ariaLabel}
      className={`inline-flex items-center justify-center min-h-11 px-4 text-base sm:text-sm border border-(--border) rounded-sm text-(--muted) hover:text-(--accent) hover:border-(--accent) transition-colors ${className}`}
    >
      <span aria-live="polite">{state === "done" ? t.done : state === "failed" ? t.failed : (label ?? t.copy)}</span>
    </button>
  );
}
