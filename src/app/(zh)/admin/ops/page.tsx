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
import { opsModel } from "@/features/admin/lib/views";

// 站長後台 · 維運（TODO A1）
// 資料在 features/admin/lib/views.ts、畫面在 AdminView（訪客參觀 /demo/admin 共用同一個畫面，TODO G4）
export const metadata: Metadata = { title: "維運" };

const intro = "部署、重啟、告警、備份。";

export default function Page() {
  return (
    <Suspense fallback={<PageShell compact eyebrow="站長後台 · Admin" title="維運" intro={intro}><LoadingBlock /></PageShell>}>
      <AdminOps />
    </Suspense>
  );
}

async function AdminOps() {
  await connection();
  if (!(await whoIsAdmin(await headers()))) notFound();
  return (
    <AdminShell title="維運" intro={intro}>
      <AdminView model={opsModel()} />
    </AdminShell>
  );
}
