"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from "react";

const subscribeHash = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};
const readHash = () => decodeURIComponent(location.hash.slice(1));

type TabItem = {
  key: string;
  label: string;
  labelEn: string;
  /** 分頁標籤右上角的小數字（例如幾項技能），沒有就不顯示 */
  count?: number;
  panel: ReactNode;
};

// 分頁切換（2026-11-05：About 原本歷程／技能／活動／足跡一路往下排，太長，改成分頁）。
// 面板內容是 server 產生好的 ReactNode，這個 client 元件只管「顯示哪一頁」：
//   - 沒選中的面板是 hidden="until-found"：HTML 裡內容都在（搜尋引擎讀得到），瀏覽器 Ctrl+F 找得到，
//     找到時瀏覽器發 beforematch → 自動切到那一頁
//   - ARIA tabs 規範：←→ / Home / End 換頁、只有目前那個 tab 在 Tab 鍵順序裡
//   - 底下那條指示線滑到選中的分頁（直接改 style，不 re-render）；列印時全部面板都印出來（globals.css）
/** panelClassName：每個面板都加上的 class，例如最小高度——各頁高度差很多時，切換分頁下面的內容才不會整塊上下跳（About，TODO P5） */
/** syncHash：點分頁時把 #<key> 寫進網址（查詢參數丟掉）（小工具合併頁用：分享出去的網址、重新整理都停在同一個分頁，計算機也靠 hash 認自己的網址參數） */
export default function Tabs({ items, label, panelClassName = "", syncHash = false }: { items: TabItem[]; label: string; panelClassName?: string; syncHash?: boolean }) {
  // 網址 #<分頁 key> 直接打開那一頁（2026-11-30）：小工具合併後，舊網址轉址到新頁的指定分頁（/tools/user-agent → /tools/ai-crawlers#ua）。
  // hash 決定「預設」是哪一頁，使用者點過之後以點的為準；只認得 items 裡有的 key，其他 hash（#about 這種錨點）不受影響。
  // 伺服器端沒有 hash，照樣先畫第一頁（useSyncExternalStore 的 server snapshot），水合後才換
  const hash = useSyncExternalStore(subscribeHash, readHash, () => "");
  const [picked, setActive] = useState<string | null>(null);
  const active = picked ?? (items.some((i) => i.key === hash) ? hash : items[0].key);
  const id = useId();
  // 頁面裡的 <a href="#refund"> 這類連結：使用者已經點過分頁（picked 有值）時，hash 變了也要跟著切（2026-12-02 小工具整併）
  const keys = items.map((i) => i.key).join("|");
  useEffect(() => {
    const onHash = () => {
      const h = readHash();
      if (keys.split("|").includes(h)) setActive(h);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [keys]);
  const list = useRef<HTMLDivElement>(null);
  const indicator = useRef<HTMLSpanElement>(null);
  const panels = useRef(new Map<string, HTMLDivElement>());

  useLayoutEffect(() => {
    const place = () => {
      // 量按鈕裡的文字區塊（不含左右 padding），指示線才剛好跟字一樣寬
      const btn = list.current?.querySelector<HTMLElement>(`[data-key="${active}"] [data-tab-label]`);
      if (!btn || !indicator.current) return;
      indicator.current.style.translate = `${btn.offsetLeft}px 0`;
      indicator.current.style.width = `${btn.offsetWidth}px`;
    };
    place();
    // 看分頁列本身的尺寸，不是整個視窗：字型晚一點載入、標籤寬度變了也會重新對齊（window resize 抓不到這種）
    const ro = new ResizeObserver(place);
    for (const el of list.current?.querySelectorAll("[data-tab-label]") ?? []) ro.observe(el);
    return () => ro.disconnect();
  }, [active]);

  // React 的 hidden 只接受 boolean，until-found 自己補上；React 之後把 hidden 改回 false 時會整個拿掉
  useEffect(() => {
    const cleanups: (() => void)[] = [];
    for (const [key, el] of panels.current) {
      if (key === active) continue;
      el.setAttribute("hidden", "until-found");
      const onMatch = () => setActive(key);
      el.addEventListener("beforematch", onMatch);
      cleanups.push(() => el.removeEventListener("beforematch", onMatch));
    }
    return () => cleanups.forEach((c) => c());
  }, [active]);

  const choose = (key: string) => {
    setActive(key);
    if (syncHash) history.replaceState(null, "", `${location.pathname}#${key}`); // 查詢參數是前一個分頁的，一起丟掉
  };

  const focusTab = (key: string) => {
    choose(key);
    list.current?.querySelector<HTMLElement>(`[data-key="${key}"]`)?.focus();
  };

  const onKeyDown = (e: KeyboardEvent, i: number) => {
    const last = items.length - 1;
    const next =
      e.key === "ArrowRight" ? (i === last ? 0 : i + 1)
      : e.key === "ArrowLeft" ? (i === 0 ? last : i - 1)
      : e.key === "Home" ? 0
      : e.key === "End" ? last
      : -1;
    if (next < 0) return;
    e.preventDefault();
    focusTab(items[next].key);
  };

  return (
    <div>
      <div
        ref={list}
        role="tablist"
        aria-label={label}
        className="tab-list filter-scroll relative flex overflow-x-auto -mx-6 px-6 sm:mx-0 sm:px-0 border-b border-(--border) mb-10 md:mb-12"
      >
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
              onClick={() => choose(t.key)}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={`group shrink-0 px-3.5 sm:px-6 first:pl-0 py-3 text-left transition-colors ${
                selected ? "text-(--accent)" : "text-(--muted) hover:text-(--text)"
              }`}
            >
              {/* 手機（2026-11-24）：只顯示中文，四個分頁一次放得下（英文在上的版本會超出畫面、切掉「FOOTPRINT」），
                  英文用 sr-only 留在可及名稱裡。桌機維持原本「英文大寫在上、中文在下」（使用者：桌機不用改） */}
              <span data-tab-label className="inline-block">
                <span className="sm:hidden flex items-start gap-1 text-sm font-light">
                  {t.label}
                  {t.count !== undefined && <span className="text-[11px] font-mono">{t.count}</span>}
                </span>
                {/* 英文頁（2026-12-01）label 跟 labelEn 一樣，只顯示一行 */}
                {t.label !== t.labelEn && <span className="sm:hidden sr-only">{t.labelEn}</span>}
                <span className="hidden sm:flex items-start gap-1 text-xs tracking-[0.2em] uppercase font-mono">
                  {t.labelEn}
                  {t.count !== undefined && <span className="text-[10px] tracking-normal">{t.count}</span>}
                </span>
                {t.label !== t.labelEn && <span className="hidden sm:block text-[11px] font-light mt-0.5">{t.label}</span>}
              </span>
            </button>
          );
        })}
        <span
          ref={indicator}
          aria-hidden
          className="absolute bottom-0 left-0 h-[2px] w-0 bg-(--accent) transition-[translate,width] duration-500 ease-(--ease-ma)"
        />
      </div>

      {items.map((t) => (
        <div
          key={t.key}
          ref={(el) => {
            if (el) panels.current.set(t.key, el);
            else panels.current.delete(t.key);
          }}
          role="tabpanel"
          id={`${id}-panel-${t.key}`}
          aria-labelledby={`${id}-tab-${t.key}`}
          hidden={t.key !== active}
          tabIndex={0}
          className={`tab-panel focus-visible:outline-offset-8 ${panelClassName}`}
        >
          {t.panel}
        </div>
      ))}
    </div>
  );
}
