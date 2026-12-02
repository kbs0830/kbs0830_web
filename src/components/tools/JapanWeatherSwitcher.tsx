"use client";

import { useId, useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from "react";

// 日本天氣總覽的城市切換（2026-12-02，9 城合成一個入口）：一排可橫向捲動的 chip（每顆至少 44px 高），選了就顯示那個城市的面板。
// 面板是 server 端算好的 ReactNode（現在幾度、這幾天、每月連結），這裡只管「顯示哪一個」，所以 9 城的內容都在 HTML 裡（搜尋引擎讀得到），
// 沒選中的用 hidden。ARIA tabs：←→／Home／End 換城市、只有目前那顆在 Tab 順序裡。
// 網址 #osaka 直接打開那個城市（選了之後用 replaceState 更新，分享出去的連結是同一個城市）；沒有 hash 就是第一個（福岡）。
type Item = { key: string; label: string; panel: ReactNode };

const subscribeHash = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};
const readHash = () => decodeURIComponent(location.hash.slice(1));

export default function JapanWeatherSwitcher({ items, label }: { items: Item[]; label: string }) {
  const hash = useSyncExternalStore(subscribeHash, readHash, () => "");
  const [picked, setPicked] = useState<string | null>(null);
  const active = picked ?? (items.some((i) => i.key === hash) ? hash : items[0].key);
  const id = useId();
  const list = useRef<HTMLDivElement>(null);

  const pick = (key: string) => {
    setPicked(key);
    history.replaceState(null, "", `#${key}`);
  };

  const onKeyDown = (e: KeyboardEvent, i: number) => {
    const last = items.length - 1;
    const next = e.key === "ArrowRight" ? (i === last ? 0 : i + 1) : e.key === "ArrowLeft" ? (i === 0 ? last : i - 1) : e.key === "Home" ? 0 : e.key === "End" ? last : -1;
    if (next < 0) return;
    e.preventDefault();
    pick(items[next].key);
    list.current?.querySelector<HTMLElement>(`[data-key="${items[next].key}"]`)?.focus();
  };

  return (
    <div>
      {/* 手機：chip 一排橫向捲動（-mx-6 讓它貼到螢幕邊，捲到哪裡都看得到）；桌機：換行排滿 */}
      <div ref={list} role="tablist" aria-label={label} className="filter-scroll -mx-6 mb-6 flex gap-2 overflow-x-auto px-6 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
        {items.map((t, i) => {
          const selected = t.key === active;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              data-key={t.key}
              id={`${id}-tab-${t.key}`}
              aria-selected={selected}
              aria-controls={`${id}-panel-${t.key}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => pick(t.key)}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={`flex min-h-11 shrink-0 items-center rounded-sm border px-4 text-sm font-light transition-colors ${
                selected ? "border-(--accent) bg-(--accent-light) text-(--accent)" : "border-(--border) text-(--text) hover:border-(--accent) hover:text-(--accent)"
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {items.map((t) => (
        <div key={t.key} role="tabpanel" id={`${id}-panel-${t.key}`} aria-labelledby={`${id}-tab-${t.key}`} hidden={t.key !== active}>
          {t.panel}
        </div>
      ))}
    </div>
  );
}
