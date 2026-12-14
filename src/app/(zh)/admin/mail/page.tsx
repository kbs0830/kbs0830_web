import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { whoIsAdmin } from "@/features/admin/lib/auth";
import AdminShell from "@/features/admin/components/AdminShell";
import AdminView from "@/features/admin/components/AdminView";
import LoadingBlock from "@/shared/ui/LoadingBlock";
import PageShell from "@/shared/layout/PageShell";
import { mailModel } from "@/features/admin/lib/views";

// 站長後台 · 寄信（TODO A1）。預覽、重寄是寫入類動作，還沒做（要防 CSRF）；頁面上不再寫「之後再加」（2026-12-14 後台整理）
// 資料在 features/admin/lib/views.ts、畫面在 AdminView（訪客參觀 /demo/admin 共用同一個畫面，TODO G4）
export const metadata: Metadata = { title: "寄信" };

const intro = "週報、月報寄到通知信箱的紀錄，以及下一封什麼時候寄。";

export default function Page() {
  return (
    <Suspense fallback={<PageShell compact eyebrow="站長後台 · Admin" title="寄信" intro={intro}><LoadingBlock /></PageShell>}>
      <AdminMail />
    </Suspense>
  );
}

async function AdminMail() {
  await connection();
  if (!(await whoIsAdmin(await headers()))) notFound();
  return (
    <AdminShell title="寄信" intro={intro}>
      <AdminView model={mailModel()} />
    </AdminShell>
  );
}
