"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from "react";
import { scrollBehavior } from "@/shared/client/motion";

const subscribeHash = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};
// 只看 hash 第一段（2026-12-03）：交通工具把選取狀態寫成 #crossing/803/2，分頁仍是 crossing（shared/transport/hash.ts）
const readHash = () => decodeURIComponent(location.hash.slice(1)).split("/")[0];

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
/** defaultKey：沒有 #hash、也還沒點過時顯示哪一頁（預設第一個；About 預設「開発活動」，2026-12-07 C3）。伺服器端也照它畫，不會閃 */
export default function Tabs({ items, label, panelClassName = "", syncHash = false, defaultKey }: { items: TabItem[]; label: string; panelClassName?: string; syncHash?: boolean; defaultKey?: string }) {
  // 網址 #<分頁 key> 直接打開那一頁（2026-11-30）：小工具合併後，舊網址轉址到新頁的指定分頁（/tools/user-agent → /tools/ai-crawlers#ua）。
  // hash 決定「預設」是哪一頁，使用者點過之後以點的為準；只認得 items 裡有的 key，其他 hash（#about 這種錨點）不受影響。
  // 伺服器端沒有 hash，照樣先畫第一頁（useSyncExternalStore 的 server snapshot），水合後才換
  const hash = useSyncExternalStore(subscribeHash, readHash, () => "");
  const [picked, setActive] = useState<string | null>(null);
  const active = picked ?? (items.some((i) => i.key === hash) ? hash : items.some((i) => i.key === defaultKey) ? defaultKey! : items[0].key);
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
  const bar = useRef<HTMLDivElement>(null);
  const indicator = useRef<HTMLSpanElement>(null);
  // 分頁比可見寬度多的時候（台鐵 5 個分頁在手機）：哪一邊還有沒看到的分頁。2026-12-03 全站 UI/UX 健檢包 A——
  // 原本最後一顆剛好整顆落在畫面外，看不出來可以往右滑
  const [more, setMore] = useState({ left: false, right: false });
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

  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const check = () => {
      const left = el.scrollLeft > 1;
      const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
      setMore((m) => (m.left === left && m.right === right ? m : { left, right }));
    };
    check();
    el.addEventListener("scroll", check, { passive: true });
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", check);
      ro.disconnect();
    };
  }, []);

  // 換分頁時把選中的那顆捲進分頁列的可見範圍（鍵盤 ←→、網址 #hash 打開後面的分頁）。
  // 只捲分頁列自己（scrollIntoView 會連整頁一起捲，分頁在第一屏下面時一載入頁面就跳下去）；多留 56px 給兩側的提示
  useEffect(() => {
    const el = list.current;
    const tab = el?.querySelector<HTMLElement>(`[data-key="${active}"]`);
    if (!el || !tab) return;
    const start = tab.offsetLeft;
    const end = start + tab.offsetWidth;
    if (start < el.scrollLeft + 56) el.scrollLeft = Math.max(0, start - 56);
    else if (end > el.scrollLeft + el.clientWidth - 56) el.scrollLeft = end - el.clientWidth + 56;
  }, [active]);

  const nudge = (dir: 1 | -1) => {
    const el = list.current;
    if (!el) return;
    const behavior = scrollBehavior();
    el.scrollBy({ left: dir * el.clientWidth * 0.6, behavior });
  };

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

  // 換頁淡入只在使用者自己切換分頁之後才有（2026-12-03）：載入時第一頁也淡入 0.5 秒，裡面最大的字（高鐵的結論句）要等動畫跑完才算畫出來，
  // 桌機 LCP 從約 260ms 拖到約 800ms。globals.css 的 .tab-panel[data-animate]
  const [switched, setSwitched] = useState(false);
  const choose = (key: string) => {
    setActive(key);
    setSwitched(true);
    // 分頁列半截在置頂列底下時（2026-12-10 健檢 P2-11#10）：換頁後內容高度變了、瀏覽器把捲動位置夾回頁尾，標題就貼在置頂列下面被切一半。
    // 把分頁列捲回置頂列正下方（只在被蓋到時才動，不會每次換頁都跳）
    requestAnimationFrame(() => {
      const top = bar.current?.getBoundingClientRect().top;
      const navBottom = document.querySelector(".nav-fade")?.getBoundingClientRect().bottom ?? 0;
      if (top !== undefined && top < navBottom + 8) window.scrollBy({ top: top - navBottom - 8, behavior: scrollBehavior() });
    });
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
      {/* 外層 relative 放兩側的「還有」提示：提示不能放在捲動容器裡面（會跟著內容捲走） */}
      <div ref={bar} className="tab-list relative scroll-mt-20 -mx-6 sm:mx-0 mb-10 md:mb-12">
      <div
        ref={list}
        role="tablist"
        aria-label={label}
        className="relative flex overflow-x-auto [scrollbar-width:none] px-6 sm:px-0 border-b border-(--border)"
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
              className={`group shrink-0 min-w-11 px-3.5 sm:px-6 first:pl-0 py-3 text-left transition-colors ${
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
      {/* 「還有分頁」提示：底色漸層蓋住半顆分頁＋箭頭，點了往那邊捲 0.6 個寬度。
          滑鼠、手指用；鍵盤用 ←→ 換分頁（ARIA tabs），所以按鈕不進 Tab 順序、讀屏也不念（tabIndex -1＋aria-hidden）。
          data-align-ignore：箭頭置中在整條分頁列的高度上（疊在分頁上面），不跟分頁標籤的文字列對齊，對齊檢查（scripts/lib/align.mjs）不量 */}
      {(["left", "right"] as const).map((side) => (
        <button
          key={side}
          type="button"
          tabIndex={-1}
          aria-hidden
          data-align-ignore
          onClick={() => nudge(side === "left" ? -1 : 1)}
          className={`tab-more absolute top-0 bottom-px ${side === "left" ? "left-0 justify-start pl-2 bg-linear-to-r" : "right-0 justify-end pr-2 bg-linear-to-l"} from-(--bg) from-40% to-transparent w-14 flex items-center text-(--muted) hover:text-(--accent) transition-opacity duration-300 ${
            more[side] ? "opacity-100" : "opacity-0 pointer-events-none"
          }`}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
            <path d={side === "left" ? "M15 18l-6-6 6-6" : "M9 18l6-6-6-6"} />
          </svg>
        </button>
      ))}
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
          data-animate={switched || undefined}
          className={`tab-panel focus-visible:outline-offset-8 ${panelClassName}`}
        >
          {t.panel}
        </div>
      ))}
    </div>
  );
}
