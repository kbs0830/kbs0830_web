"use client";

import { useEffect, useRef, useState } from "react";
import { useScrolledPast } from "@/shared/client/hooks";
import { useLocale } from "@/shared/client/use-locale";
import { ui } from "@/shared/i18n/ui";
import { scrollBehavior } from "@/shared/client/motion";

// 右下角「↑ 回頂端」：捲超過一個螢幕才出現。首頁跟所有 PageShell 子頁面都有；減少動態開著時不用平滑捲動。
// 2026-11-24 加過一顆手機的「↓ 到頁尾」（去頁尾的頁面索引），同一天頁面索引收進右上角選單後就拿掉了
// ——手機上要找其他頁面開選單就好，不必捲到底，右下角也少一顆按鈕擋內容
// 2026-11-27（TODO Q9）：支援 animation-timeline: scroll() 的瀏覽器改純 CSS（globals.css 的 .back-to-top-fade：捲過一個螢幕時淡入），
// 不用 JS 逐次判斷捲動位置；不支援的瀏覽器照舊用 useScrolledPast（2026-11-29 從這裡自己抄的一份 scroll／resize 監聽改用共用 hook）

/** 門檻是「一個螢幕高」，視窗大小變了會跟著重算（useScrolledPast 也聽 resize）；放 module 層級，每次 render 都是同一個函式 */
const oneScreen = () => window.innerHeight;


// 44×44（2026-12-03 全站 UI/UX 健檢包 A，原本 40×40）
const btn =
  "fixed right-6 z-40 w-11 h-11 flex items-center justify-center border border-(--border) bg-(--bg) text-(--muted) hover:border-(--accent) hover:text-(--accent) rounded-sm transition-[opacity,translate,visibility,color,border-color] duration-250";
const shown = (on: boolean) => (on ? "opacity-100 translate-y-0" : "invisible opacity-0 translate-y-2");

/**
 * 頁尾（或標了 data-back-to-top-clear 的那一列）碰到按鈕就回 true：按鈕占視窗底往上 32～76px，
 * 所以元素的上緣一進到「視窗底往上 32px」就算（rootMargin -32px）。
 * 2026-12-08 修：原本是 -76px（元素進到按鈕「上緣」才淡出），頁尾第一行字（頁尾上緣 +22px 起）在上緣離視窗底 54～76px 之間
 * 會跟還亮著的按鈕疊在一起（Gemini 看首頁截圖：按鈕壓到頁尾時間文字）；連絡先最底下的「高雄／福岡 時刻」那一列在頁尾上面，
 * 手機最右邊的「福岡 20:16 ●」同樣會被壓到，所以那一列也標記。
 * 頁尾可能比這個元件晚才出現（串流），所以用 MutationObserver 補掃
 */
function useFooterInView(): boolean {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const seen = new Map<Element, boolean>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) seen.set(e.target, e.isIntersecting);
        setInView([...seen.values()].some(Boolean));
      },
      { rootMargin: "0px 0px -32px 0px" },
    );
    const scan = () => {
      for (const f of document.querySelectorAll("footer, [data-back-to-top-clear]")) {
        if (!seen.has(f)) {
          seen.set(f, false);
          io.observe(f);
        }
      }
    };
    scan();
    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      mo.disconnect();
      io.disconnect();
    };
  }, []);
  return inView;
}

/** 往上捲停下來之後，按鈕還留多久（毫秒）。夠人伸手去點，又不會一直壓在右側操作欄上 */
const AWAKE_MS = 2200;

/**
 * 「想回頂端」才出現（2026-12-10 健檢 P1-13）：原本捲過一個螢幕後常駐右下角，剛好壓在右側的操作欄上——
 * JR Pass 區段列的「＋」、/tools 每一列的收藏星星、機場頁右邊的班次字，手機上都被它蓋住。
 * 現在只在「往上捲」的時候出現（人往上捲通常就是想回頂端），往下捲立刻收起，停止捲動 AWAKE_MS 後淡出；
 * 滑鼠停在鈕上、鍵盤對焦到鈕上時不收。收起時 pointer-events:none（點擊直接穿過去點到底下的東西），但仍然可以用 Tab 對焦——對焦到就顯示。
 * 直接改外層元素的 data-awake，不經過 React state：捲動時不會重繪。
 */
function useAwakeOnScrollUp(wrap: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    let lastY = window.scrollY;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let held = false; // 滑鼠在鈕上
    const sleep = () => el.removeAttribute("data-awake");
    const arm = () => {
      clearTimeout(timer);
      if (!held) timer = setTimeout(sleep, AWAKE_MS);
    };
    const onScroll = () => {
      const y = window.scrollY;
      const dy = y - lastY;
      lastY = y;
      if (dy < -2) {
        el.setAttribute("data-awake", "");
        arm();
      } else if (dy > 2) {
        clearTimeout(timer);
        sleep();
      }
    };
    const onEnter = () => {
      held = true;
      clearTimeout(timer);
    };
    const onLeave = () => {
      held = false;
      arm();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    const btn = el.querySelector("button");
    btn?.addEventListener("pointerenter", onEnter);
    btn?.addEventListener("pointerleave", onLeave);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
      btn?.removeEventListener("pointerenter", onEnter);
      btn?.removeEventListener("pointerleave", onLeave);
    };
  }, [wrap]);
}

export default function BackToTop() {
  const visible = useScrolledPast(oneScreen);
  const atFooter = useFooterInView();
  const t = ui(useLocale());
  const wrap = useRef<HTMLDivElement>(null);
  useAwakeOnScrollUp(wrap);

  return (
    // 頁尾在畫面時整顆淡出（2026-12-07，使用者「甲」）：外層只管 opacity／visibility／inert，不跟按鈕自己的捲動動畫（.back-to-top-fade 會蓋過按鈕的 opacity）搶；
    // inert＝不能點、不能 Tab、螢幕閱讀器也讀不到
    // 平常 opacity-0＋pointer-events-none（見 useAwakeOnScrollUp）；往上捲時 data-awake、鍵盤對焦到鈕時 focus-within 才亮
    <div
      ref={wrap}
      inert={atFooter}
      className={`opacity-0 pointer-events-none data-awake:opacity-100 data-awake:pointer-events-auto focus-within:opacity-100 focus-within:pointer-events-auto transition-[opacity,visibility] duration-250 ${atFooter ? "invisible opacity-0!" : ""}`}
    >
      <button
        type="button"
        id="back-to-top"
        onClick={() => window.scrollTo({ top: 0, behavior: scrollBehavior() })}
        className={`${btn} bottom-8 back-to-top-fade ${shown(visible)}`}
        aria-label={t.backToTop}
      >
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <path d="M18 15l-6-6-6 6" />
        </svg>
      </button>
    </div>
  );
}
