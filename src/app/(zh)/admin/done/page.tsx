import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { whoIsAdmin } from "@/features/admin/lib/auth";
import AdminShell from "@/features/admin/components/AdminShell";
import DoneList from "@/features/admin/components/DoneList";
import LoadingBlock from "@/shared/ui/LoadingBlock";
import PageShell from "@/shared/layout/PageShell";
import { listDone } from "@/features/admin/lib/db";

// 站長後台 · 完成紀錄（data/admin.db 的 done_log 表；2026-11-26 從 DONE.md 搬進來，DONE.md 已刪）。
// Claude 新增用 `node scripts/admin-db.js done add …`，查用 `done search <關鍵字>`。
export const metadata: Metadata = { title: "完成" };

const intro = "做完的事，新的在上面，可以搜尋、點開看全文。Claude 做完東西直接寫進這裡。";

export default function Page() {
  return (
    <Suspense fallback={<PageShell compact eyebrow="站長後台 · Admin" title="完成" intro={intro}><LoadingBlock /></PageShell>}>
      <AdminDone />
    </Suspense>
  );
}

async function AdminDone() {
  await connection();
  if (!(await whoIsAdmin(await headers()))) notFound();
  // 只帶日期＋標題；全文點開才抓（/api/admin/done，2026-11-26 使用者：「admin 後台開始卡了」）
  let items: { id: number; day: string | null; title: string }[] = [];
  try {
    items = listDone().map(({ id, day, title }) => ({ id, day, title }));
  } catch {}
  return (
    <AdminShell title="完成" intro={intro}>
      {items.length === 0 ? (
        <p className="text-sm font-light text-(--warn) mb-12">還沒有完成紀錄（done_log 表是空的）。</p>
      ) : (
        <DoneList items={items} />
      )}
    </AdminShell>
  );
}
