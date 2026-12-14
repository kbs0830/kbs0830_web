import type { Route } from "next";
import Link from "next/link";
import { AdminSection } from "@/features/admin/components/AdminParts";
import { ADMIN_GROUPS, ADMIN_PAGES, type AdminGroup } from "@/features/admin/lib/nav";

// 總覽的頁面入口（2026-12-14，使用者：「派工人整理後台!」）：分頁列只有名字，手機上 12 個收在「更多」裡看不到用途。
// 總覽上分兩塊：
//   AdminQuick：「常用」四個（待辦、工人、流量、維運）放在「要你處理」底下，手機一排兩個
//   AdminDirectory：其他頁照 nav.ts 的分組列在最底下，每個一行用途（暫停中的放最後）
// base：真後台 /admin、訪客參觀 /demo/admin（訪客參觀沒有 private 的頁）。Server Component，不用 JS

type Page = (typeof ADMIN_PAGES)[number] & { to: Route };

function pagesFor(base: "/admin" | "/demo/admin"): Page[] {
  return ADMIN_PAGES.filter((p) => p.href !== "/admin" && (base === "/admin" || !p.private)).map((p) => ({
    ...p,
    to: (base === "/admin" ? p.href : p.href.replace(/^\/admin/, base)) as Route,
  }));
}

export function AdminQuick({ base = "/admin" }: { base?: "/admin" | "/demo/admin" }) {
  const main = pagesFor(base).filter((p) => p.group === "main");
  return (
    <nav aria-label="常用頁面" className="mb-6">
      <ul className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {main.map((p) => (
          <li key={p.href}>
            <Link
              prefetch={false}
              href={p.to}
              className="group flex h-full min-h-11 flex-col rounded-sm border border-(--border) px-3 py-2.5 hover:border-(--accent) transition-colors"
            >
              <span className="flex items-baseline gap-1.5 text-sm text-(--text) group-hover:text-(--accent)">
                {p.label}
                <span aria-hidden className="ml-auto text-xs text-(--muted)">→</span>
              </span>
              <span className="mt-0.5 text-xs font-light text-(--muted) line-clamp-2">{p.desc}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function AdminDirectory({ base = "/admin" }: { base?: "/admin" | "/demo/admin" }) {
  const pages = pagesFor(base).filter((p) => p.group !== "main");
  const groups = Map.groupBy(pages, (p) => p.group);
  return (
    <AdminSection title="其他頁面" en="All pages" count={pages.length}>
      <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
        {[...groups].map(([g, list]) => (
          <section key={g} aria-labelledby={`admin-dir-${g}`}>
            <h3 id={`admin-dir-${g}`} className="mb-1 text-xs text-(--muted)">
              {ADMIN_GROUPS[g as AdminGroup].label}
            </h3>
            <ul className="border-y border-(--border) divide-y divide-(--border)">
              {list.map((p) => (
                <li key={p.href}>
                  <Link prefetch={false} href={p.to} className="group flex min-h-11 flex-col justify-center py-2 hover:bg-(--surface) transition-colors">
                    <span className="text-sm text-(--text) group-hover:text-(--accent)">{p.label}</span>
                    <span className="text-xs font-light text-(--muted) line-clamp-2">{p.desc}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </AdminSection>
  );
}
