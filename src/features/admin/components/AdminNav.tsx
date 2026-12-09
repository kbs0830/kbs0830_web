"use client";
import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ADMIN_PAGES } from "@/features/admin/lib/nav";

// 後台分頁列：捲動時黏在畫面頂端（手機切頁不用滑回最上面），一排膠囊按鈕，手機橫向捲動。
// 目前所在頁＝實心強調色＋aria-current。
// base：真後台 /admin、訪客參觀 /demo/admin（TODO G4，分頁一樣、網址前綴不同）
export default function AdminNav({ base = "/admin" }: { base?: "/admin" | "/demo/admin" }) {
  const path = usePathname();
  return (
    <nav
      aria-label="站長後台"
      className="sticky top-0 z-30 -mx-6 px-6 py-2 mb-6 bg-(--nav-bg) backdrop-blur-md border-b border-(--border)"
    >
      <ul className="flex gap-0.5 sm:gap-1.5 overflow-x-auto whitespace-nowrap [scrollbar-width:none]">
        {ADMIN_PAGES.filter((p) => base === "/admin" || !p.private).map((p, i, list) => {
          const href = (base === "/admin" ? p.href : p.href.replace(/^\/admin/, base)) as Route;
          const active = path === href;
          // 組與組之間一條細線（日常／監看／數據，分組見 features/admin/lib/nav.ts）
          const newGroup = i > 0 && list[i - 1].group !== p.group;
          return (
            <li key={p.href} className="shrink-0 flex items-center">
              {newGroup && <span aria-hidden className="mr-0.5 sm:mr-1.5 ml-0.5 h-4 w-px bg-(--border)" />}
              {/* prefetch 關掉（2026-11-26 使用者：「admin 後台開始卡了」）：每頁都是即時資料、待辦／完成頁一頁三五百 KB，
                  一打開後台就把 7 個分頁全部預先抓一次，手機經過 Cloudflare 要等很久。改成按了才抓 */}
              <Link
                prefetch={false}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex items-center h-9 pill-3/9 sm:pill-3.5/9 rounded-full text-sm transition-colors ${
                  active ? "bg-(--accent) text-(--bg)" : "text-(--muted) hover:text-(--text) hover:bg-(--surface)"
                }`}
              >
                {p.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
