"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { scrollBehavior } from "@/shared/client/motion";
import { useMediaQuery } from "@/shared/client/hooks";

// 輸入區＋結果的版型（2026-12-03，parts/18.md §10.2 #4 #S）：
//   - 手機／平板（< 1024px）：單欄，輸入區在上（第一屏內）、結果在下；捲過輸入區後底部出現「改查詢」黏性列（顯示目前條件，點了捲回輸入區並對焦第一個欄位）。
//     768px 也用單欄：340px 輸入欄＋剩 380px 給圖與清單太擠。
//   - 桌機（≥ 1024px）：左欄 340px 輸入區 sticky，右欄結果；輸入區一直看得到，不需要黏性列。
// requery：黏性列上的條件摘要（例「803 次・星期三」）；不給就不出黏性列。
export default function QueryLayout({ query, children, requery, requeryLabel }: { query: ReactNode; children: ReactNode; requery?: string; requeryLabel: string }) {
  const panel = useRef<HTMLDivElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const [past, setPast] = useState(false); // 輸入區已經捲出畫面、結果在畫面裡
  // 桌機兩欄不需要黏性列；用 useMediaQuery，視窗拉寬拉窄會跟著變（原本只在捲動時才重查）。server 端 null → 不顯示
  const wide = useMediaQuery("(width >= 1024px)");
  const show = past && wide === false;
  const id = useId();

  useEffect(() => {
    const p = panel.current;
    const r = results.current;
    if (!p || !r) return;
    let above = false; // 輸入區已經捲到畫面上方外面
    let inResults = false;
    const update = () => setPast(above && inResults);
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.target === p) above = !e.isIntersecting && e.boundingClientRect.top < 0;
        else inResults = e.isIntersecting;
      }
      update();
    });
    io.observe(p);
    io.observe(r);
    return () => io.disconnect();
  }, []);

  const back = () => {
    const p = panel.current;
    if (!p) return;
    p.scrollIntoView({ block: "start", behavior: scrollBehavior() });
    p.querySelector<HTMLElement>("input, select, button")?.focus({ preventScroll: true });
  };

  return (
    <div className="lg:grid lg:grid-cols-[340px_minmax(0,1fr)] lg:items-start lg:gap-12">
      <div ref={panel} id={`${id}-q`} className="scroll-mt-20 space-y-4 lg:sticky lg:top-20">
        {query}
      </div>
      <div ref={results} className="mt-8 min-w-0 lg:mt-0">
        {children}
      </div>
      {requery && (
        <div
          aria-hidden={!show}
          inert={!show}
          className={`fixed inset-x-0 bottom-0 z-40 border-t border-(--border) bg-(--bg)/95 px-6 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-sm transition-[translate,opacity] duration-300 ease-(--ease-ma) motion-reduce:transition-none lg:hidden ${
            show ? "translate-y-0 opacity-100" : "translate-y-full opacity-0"
          }`}
        >
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
            <p className="min-w-0 truncate text-sm font-light text-(--text)">{requery}</p>
            <button type="button" data-track="requery" onClick={back} aria-controls={`${id}-q`} className="min-h-11 shrink-0 rounded-sm border border-(--accent) px-4 text-sm font-light text-(--accent)">
              {requeryLabel}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
