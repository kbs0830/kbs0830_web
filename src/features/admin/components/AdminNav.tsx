"use client";
import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { ADMIN_PAGES } from "@/features/admin/lib/nav";

// 後台分頁列：捲動時黏在畫面頂端（手機切頁不用滑回最上面），一排膠囊按鈕。
// 目前所在頁＝實心強調色＋aria-current。
// base：真後台 /admin、訪客參觀 /demo/admin（TODO G4，分頁一樣、網址前綴不同）
//
// 手機（< 640px，2026-12-11 三家 AI 討論 C8）：原本 16 個分頁一排橫捲，390px 只看得到前 4～5 個，
// 而且在後段分頁（例：寄信在 x=418～478）時目前分頁在畫面外。改成固定 4 個（nav.ts 的 mobile）＋「更多 ▾」：
// 目前在「更多」裡的分頁時，按鈕直接寫那一頁的名字、用實心強調色，所以目前分頁一定看得到；切到後段分頁 2 次點擊。
// 「更多」用原生 popover（點旁邊、Esc 關，不用自己寫 JS），支援 anchor positioning 的瀏覽器貼在按鈕下方。
// 桌機照舊一排全部；窄桌機（640～1024px）一排放不下時，換頁後把目前分頁捲進畫面。
export default function AdminNav({ base = "/admin" }: { base?: "/admin" | "/demo/admin" }) {
  const path = usePathname();
  const listRef = useRef<HTMLUListElement>(null);
  // hideInNav（看板）只在總覽的清單，不進分頁列
  const pages = ADMIN_PAGES.filter((p) => !p.hideInNav && (base === "/admin" || !p.private)).map((p) => ({
    ...p,
    to: (base === "/admin" ? p.href : p.href.replace(/^\/admin/, base)) as Route,
  }));
  const pinned = pages.filter((p) => p.mobile);
  const more = pages.filter((p) => !p.mobile);
  const activeMore = more.find((p) => p.to === path);

  // 目前分頁捲進畫面（只捲分頁列本身，不動整頁的捲動位置，所以不用 scrollIntoView）
  useEffect(() => {
    const ul = listRef.current;
    const cur = ul?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!ul || !cur || ul.scrollWidth <= ul.clientWidth) return;
    const left = cur.offsetLeft - ul.offsetLeft;
    if (left < ul.scrollLeft || left + cur.offsetWidth > ul.scrollLeft + ul.clientWidth) {
      ul.scrollLeft = Math.max(0, left - (ul.clientWidth - cur.offsetWidth) / 2);
    }
  }, [path]);

  // 手機的左右留白比桌機小（2026-12-14）：360px（A21s）時 4 個固定分頁＋「更多」原本要 336px、只有 312px 可用，
  // 切到「雷達 CSV」「YouTube」時按鈕超出螢幕 30px（整頁可以橫向捲）。現在每顆 52px，4 顆＋間距 215px，「更多」最寬約 95px 剛好放得下
  const pill = (active: boolean) =>
    `inline-flex items-center h-9 pill-2/9 sm:pill-3/9 rounded-full text-sm transition-colors ${
      active ? "bg-(--accent) text-(--bg)" : "text-(--muted) hover:text-(--text) hover:bg-(--surface)"
    }`;
  const moreId = `admin-more-${base === "/admin" ? "admin" : "demo"}`;

  return (
    <nav
      aria-label="站長後台"
      className="sticky top-0 z-30 -mx-6 px-6 py-2 mb-6 bg-(--nav-bg) backdrop-blur-md border-b border-(--border)"
    >
      {/* 桌機：一排全部（原本的樣子）。2026-12-14 分組 3→6 組多了 3 條線，間距 gap-1.5→1、膠囊留白 3.5→3，1280／1440 一排放得下 16 個 */}
      <ul ref={listRef} className="hidden sm:flex gap-1 overflow-x-auto whitespace-nowrap [scrollbar-width:none]">
        {pages.map((p, i, list) => {
          // 組與組之間一條細線（常用／內容與紀錄／機器／數據／檔案／暫停中，分組見 features/admin/lib/nav.ts）
          const newGroup = i > 0 && list[i - 1].group !== p.group;
          return (
            <li key={p.href} className="shrink-0 flex items-center">
              {newGroup && <span aria-hidden className="mr-1.5 ml-0.5 h-4 w-px bg-(--border)" />}
              {/* prefetch 關掉（2026-11-26 使用者：「admin 後台開始卡了」）：每頁都是即時資料、待辦／完成頁一頁三五百 KB，
                  一打開後台就把 7 個分頁全部預先抓一次，手機經過 Cloudflare 要等很久。改成按了才抓 */}
              <Link prefetch={false} href={p.to} aria-current={p.to === path ? "page" : undefined} className={pill(p.to === path)}>
                {p.label}
              </Link>
            </li>
          );
        })}
      </ul>

      {/* 手機：固定 4 個＋更多 */}
      <ul className="flex sm:hidden items-center gap-0.5 whitespace-nowrap">
        {pinned.map((p) => (
          <li key={p.href} className="shrink-0">
            <Link prefetch={false} href={p.to} aria-current={p.to === path ? "page" : undefined} className={pill(p.to === path)}>
              {p.label}
            </Link>
          </li>
        ))}
        <li className="ml-auto shrink-0">
          <button
            type="button"
            popoverTarget={moreId}
            aria-label={activeMore ? `目前在「${activeMore.label}」，打開其他分頁` : "更多分頁"}
            className={`admin-more-btn ${pill(!!activeMore)} gap-1`}
          >
            {/* 目前分頁名字太長也不撐破一排（最長「雷達 CSV」） */}
            <span className="max-w-[4.2em] truncate">{activeMore?.label ?? "更多"}</span>
            <span aria-hidden className="text-[10px]">▾</span>
          </button>
          <div popover="auto" id={moreId} className="admin-more-pop">
            <ul>
              {more.map((p, i, list) => {
                const active = p.to === path;
                const newGroup = i > 0 && list[i - 1].group !== p.group;
                return (
                  <li key={p.href} className={newGroup ? "mt-1 pt-1 border-t border-(--border)" : undefined}>
                    <Link
                      prefetch={false}
                      href={p.to}
                      aria-current={active ? "page" : undefined}
                      // 站內換頁不會把 popover 拿掉，按了就自己收起來
                      onClick={(e) => e.currentTarget.closest<HTMLElement>("[popover]")?.hidePopover()}
                      className={`flex flex-col rounded-sm px-3 py-2 transition-colors ${
                        active ? "bg-(--accent) text-(--bg)" : "text-(--text) hover:bg-(--surface)"
                      }`}
                    >
                      <span className="text-sm">{p.label}</span>
                      <span className={`text-xs font-light line-clamp-1 ${active ? "text-(--bg)" : "text-(--muted)"}`}>{p.desc}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </li>
      </ul>
    </nav>
  );
}
