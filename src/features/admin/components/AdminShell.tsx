import type { ReactNode } from "react";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { after } from "next/server";
import PageShell from "@/shared/layout/PageShell";
import AdminNav from "@/features/admin/components/AdminNav";
import AutoNotMe from "@/features/admin/components/AutoNotMe";
import KeepLoginToggle from "@/features/admin/components/KeepLoginToggle";
import { whoIsAdmin, type AdminIdentity } from "@/features/admin/lib/auth";
import { logAdminVisit } from "@/features/admin/lib/login-log";

// 後台每一頁的外框：PageShell（compact：手機一打開就看到內容）＋分頁列。頁面裡再驗一次門禁（proxy.ts 是第一道）。
// 讀 headers() 是即時資料，所以呼叫端要包在 <Suspense> 裡（照 /radar 的寫法）；fallback 用 <PageShell compact …>。
export default async function AdminShell({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  const h = await headers();
  const who = await whoIsAdmin(h);
  if (!who) notFound();
  // 登入紀錄（TODO G3）：回應送出去之後才寫資料庫
  after(() => logAdminVisit(who, h));
  return (
    <PageShell compact backHref="/" backLabel="回網站" eyebrow="站長後台 · Admin" title={title} intro={intro}>
      <AutoNotMe />
      <LoginBar who={who} />
      {/* 全文搜尋（TODO S4）：純 GET 表單，不用 JS；結果在 /admin/search */}
      <form action="/admin/search" role="search" className="mb-3">
        <input
          type="search"
          name="q"
          aria-label="搜尋後台（待辦、完成紀錄、操作紀錄）"
          placeholder="搜尋待辦、完成紀錄…"
          className="h-9 w-full rounded-sm border border-(--field-border) bg-(--bg) px-3 text-sm text-(--text) placeholder:text-(--muted)"
        />
      </form>
      <AdminNav />
      {children}
    </PageShell>
  );
}

/**
 * 現在是怎麼登入的＋登出（2026-11-26，使用者：「我沒辦法登出呀」）。
 * Cloudflare 登入：/cdn-cgi/access/logout（Cloudflare 自己的網址，會撤銷整個 Access 登入，所有 app 一起；Cloudflare 文件
 * session-management「Log out as a user」）。用 <a> 不用 <Link>：要整頁跳到 Cloudflare，不是站內換頁。
 * 家裡網路、桌機本機本來就沒登入這回事，只顯示是哪一種。
 */
function LoginBar({ who }: { who: AdminIdentity }) {
  return (
    <p className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-(--muted)">
      <span aria-hidden className={`size-1.5 rounded-full ${who.via === "access" ? "bg-(--ok)" : "bg-(--accent)"}`} />
      {who.via === "access" ? (
        <>
          <span>已登入 {who.email}</span>
          <span className="ml-auto inline-flex flex-wrap items-center gap-2">
          <KeepLoginToggle />
          <a
            href="/cdn-cgi/access/logout"
            className="inline-flex items-center h-8 pill-3/8 rounded-full border border-(--border) text-(--text) hover:border-(--warn) hover:text-(--warn) transition-colors"
          >
            登出
          </a>
          </span>
        </>
      ) : (
        <span>{who.via === "ip" ? "家裡網路（免登入）" : "桌機本機（免登入）"}，不用登出</span>
      )}
    </p>
  );
}

export { AdminSection, AdminTiles, type Tone } from "@/features/admin/components/AdminParts";
