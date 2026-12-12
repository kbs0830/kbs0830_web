"use client";

import { useEffect, useState } from "react";
import { scrollBehavior } from "@/shared/client/motion";

// 手機底部浮動合計條（2026-12-12，從租屋試算抽出來，買房持有成本也用）。
// 輸入欄把首屏填滿、結果在下面一整屏之外時，改欄位看不到結果在變；明細（detailId 那個元素）還在畫面下方時浮一條合計，
// 明細進到畫面就收起來，不重複。桌機不浮。name 決定 class／data 屬性（`.${name}-bar`、`data-${name}-bar`、testid `${name}-bar-total`）。
export default function FloatingTotal({
  name,
  detailId,
  label,
  value,
  sub,
  spoken,
  go,
}: {
  name: string;
  detailId: string;
  label: string;
  /** 大字合計（已格式化） */
  value: string;
  /** 大字旁邊的小字（可省略） */
  sub?: string;
  /** 給螢幕閱讀器唸的完整句子；延遲 1 秒更新，連續打字不會每個字唸一次 */
  spoken: string;
  go: string;
}) {
  const [below, setBelow] = useState(false);
  useEffect(() => {
    const el = document.getElementById(detailId);
    if (!el) return;
    // 下緣縮 64px：明細頂端爬到合計條上方才算「看得到」，不會被條壓住
    const io = new IntersectionObserver(([e]) => setBelow(!e.isIntersecting && e.boundingClientRect.top > 0), { rootMargin: "0px 0px -64px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [detailId]);
  const [said, setSaid] = useState(spoken);
  useEffect(() => {
    const id = setTimeout(() => setSaid(spoken), 1000);
    return () => clearTimeout(id);
  }, [spoken]);
  const state = below ? "show" : "hide";
  const attrs = { "data-total-bar": state, [`data-${name}-bar`]: state };
  return (
    <div
      aria-hidden={!below}
      inert={!below}
      {...attrs}
      className={`total-bar ${name}-bar fixed inset-x-0 bottom-0 z-40 border-t border-(--border) bg-(--bg)/95 px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-sm transition-[translate,opacity] duration-300 ease-(--ease-ma) motion-reduce:transition-none lg:hidden ${
        below ? "translate-y-0 opacity-100" : "translate-y-full opacity-0"
      }`}
    >
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-(--muted) font-mono">{label}</p>
          <p aria-hidden="true" data-testid={`${name}-bar-total`} className="truncate text-2xl font-light font-mono text-(--accent)">
            {value}
            {sub && <span className="ml-2 text-xs text-(--muted)">{sub}</span>}
          </p>
          <span className="sr-only" role="status" aria-live="polite">
            {said}
          </span>
        </div>
        <button
          type="button"
          aria-controls={detailId}
          onClick={() => document.getElementById(detailId)?.scrollIntoView({ block: "start", behavior: scrollBehavior() })}
          className="min-h-11 shrink-0 rounded-sm border border-(--accent) px-4 text-sm font-light text-(--accent)"
        >
          {go}
        </button>
      </div>
    </div>
  );
}
