"use client";

import { useCallback, useRef, useState } from "react";
import Link from "next/link";
import Collapse from "@/components/ui/Collapse";
import SiteIndex from "@/components/layout/SiteIndex";
import { useMenuDismiss } from "@/components/layout/useMenuDismiss";

// 子頁面（PageShell）的手機選單（2026-11-24，使用者：「手機版多利用右上角選單做收納」）。
// 跟首頁 NavBar 的抽屜同一份目錄（SiteIndex）跟同樣的收起規則（useMenuDismiss）；
// 面板疊在內容上面（absolute），不把內容往下推。
// 2026-11-29 使用者：「電腦版右上角做一個像手機版的列表」：桌機也顯示，面板改成從按鈕靠右往下展開、三欄（SiteIndex）。
// 首頁 NavBar 的桌機版也用這個（手機版首頁還是 NavBar 自己的抽屜，裡面多了三個錨點）。
const lineClass = "block w-5 h-px bg-(--muted) transition duration-200";

export default function PageMenu({
  className = "",
  buttonClassName = "w-10 h-11 -mx-2 -my-3.5",
  panelClassName = "mt-3",
}: {
  /** 外層：首頁 NavBar 傳 hidden sm:block（手機用 NavBar 自己的抽屜） */
  className?: string;
  /** 按鈕可點範圍（版面上的負 margin 依各自的列高調） */
  buttonClassName?: string;
  /** 面板跟按鈕的距離 */
  panelClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useMenuDismiss(open, close, { container, button, panel });

  return (
    <div ref={container} className={`sm:relative ${className}`}>
      <button
        ref={button}
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`group ${buttonClassName} flex flex-col items-center justify-center gap-[5px]`}
        aria-label="選單"
        aria-expanded={open}
      >
        <span className={`${lineClass} group-aria-expanded:translate-y-[6px] group-aria-expanded:rotate-45`} />
        <span className={`${lineClass} group-aria-expanded:opacity-0`} />
        <span className={`${lineClass} group-aria-expanded:-translate-y-[6px] group-aria-expanded:-rotate-45`} />
      </button>
      <div className={`absolute left-0 right-0 top-full z-40 sm:left-auto sm:-right-2 sm:w-176 sm:max-w-[calc(100vw-3rem)] ${panelClassName}`}>
        <Collapse open={open} className={`bg-(--bg) rounded-sm ${open ? "border border-(--border) shadow-sm" : ""}`}>
          <div ref={panel} className="px-5 py-4 sm:px-7 sm:py-6 max-h-[70svh] sm:max-h-[calc(100svh-6rem)] overflow-y-auto overscroll-contain">
            <Link href="/" onClick={close} className="inline-block py-2 mb-2 text-[15px] font-light text-(--text) hover:text-(--accent) transition-colors">
              首頁 <span className="text-[10px] tracking-wider text-(--muted) font-mono">Home</span>
            </Link>
            <SiteIndex onNavigate={close} />
          </div>
        </Collapse>
      </div>
    </div>
  );
}
