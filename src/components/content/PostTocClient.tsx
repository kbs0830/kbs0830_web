"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import Collapse from "@/components/ui/Collapse";

// 文章目錄的 client 部分（2026-12-01 改版）。目錄本身（標題文字、連結）在 PostToc.tsx 由 server 產生，這裡只有：
// - TocToggle：手機（lg 以下）收在標題下方的那一行，按了用 <Collapse> 展開
// - TocSpy：捲動時標示目前讀到哪一段。支援 CSS `scroll-target-group` 的瀏覽器（Chromium；Playwright 的 Chromium 159 實測有）完全不用這段，
//   由 :target-current 自己標（樣式在 PostToc.tsx）；不支援的瀏覽器（用 CSS.supports 判斷，訪客約兩成是 Safari）才掛捲動監聽

export function TocToggle({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="border-l-2 border-(--border) pl-4">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
        className="-my-2 py-2 text-left text-xs text-(--muted) font-mono tracking-wide hover:text-(--accent) transition-colors"
      >
        <span aria-hidden="true">{open ? "▾" : "▸"}</span> {label}
      </button>
      <Collapse open={open}>
        <div id={id} className="pt-3">
          {children}
        </div>
      </Collapse>
    </div>
  );
}

// 「目前這段」＝最後一個捲過畫面上方 1/4 的 h2（跟 Chrome 的 :target-current 看起來差不多）
const LINE = 0.25;

export function TocSpy() {
  useEffect(() => {
    if (CSS.supports("scroll-target-group: auto")) return;
    const links = [...document.querySelectorAll<HTMLAnchorElement>("[data-toc] a[href^='#']")];
    const targets = [...new Set(links.map((a) => decodeURIComponent(a.hash.slice(1))))]
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    if (targets.length === 0) return;

    let frame = 0;
    const update = () => {
      frame = 0;
      const line = innerHeight * LINE;
      const current = targets.findLast((el) => el.getBoundingClientRect().top <= line);
      for (const a of links) a.toggleAttribute("data-current", current !== undefined && decodeURIComponent(a.hash.slice(1)) === current.id);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll, { passive: true });
    return () => {
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);
  return null;
}
