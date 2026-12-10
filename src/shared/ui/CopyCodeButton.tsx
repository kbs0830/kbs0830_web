"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale } from "@/shared/client/use-locale";
import { ui } from "@/shared/i18n/ui";

// 文章程式碼區塊右上角的「複製」（TODO A6，2026-11-21）。程式碼本身是 server 產生的 <pre>，
// 這裡只是一顆按鈕：點了讀同一個容器裡 <pre> 的文字。沒有 JS 時按鈕不顯示（initial hidden，掛上才出現）。
// 英文文章頁也用這顆（post-mdx.tsx 中英共用）：字串照網址取 shared/i18n/ui.ts 的那份（2026-12-01，英文頁不能有漢字）
export default function CopyCodeButton() {
  const t = ui(useLocale());
  const ref = useRef<HTMLButtonElement>(null);
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    ref.current?.removeAttribute("hidden");
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const copy = async () => {
    const pre = ref.current?.parentElement?.querySelector("pre");
    if (!pre) return;
    try {
      await navigator.clipboard.writeText(pre.innerText.replace(/\n$/, ""));
      setState("copied");
    } catch {
      setState("failed"); // 非 https、被瀏覽器擋
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), 1600);
  };

  return (
    <button
      ref={ref}
      type="button"
      hidden
      onClick={() => void copy()}
      aria-label={t.copyCodeLabel}
      className="absolute top-2 right-2 px-2 py-1 text-[11px] before:absolute before:-inset-x-1.5 before:-inset-y-3 before:content-[''] max-sm:before:-inset-y-3.5 font-mono rounded-sm border border-(--border) bg-(--bg) text-(--muted) hover:text-(--accent) hover:border-(--accent) transition-colors sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
    >
      <span aria-live="polite">{state === "copied" ? t.copyCodeDone : state === "failed" ? t.copyCodeFailed : t.copyCode}</span>
    </button>
  );
}
