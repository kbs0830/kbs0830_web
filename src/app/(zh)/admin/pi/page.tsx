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
import { piModel } from "@/features/admin/lib/pi-health";

// 站長後台 · 樹莓派（2026-11-26）：自家雷達樹莓派的健康。資料在 features/admin/lib/pi-health.ts、畫面在 AdminView（訪客參觀共用）
export const metadata: Metadata = { title: "樹莓派" };

const intro = "自家雷達樹莓派的溫度、CPU、記憶體、供電、記憶卡。每 5 分鐘更新，出問題會寄信。";

export default function Page() {
  return (
    <Suspense fallback={<PageShell compact eyebrow="站長後台 · Admin" title="樹莓派" intro={intro}><LoadingBlock /></PageShell>}>
      <AdminPi />
    </Suspense>
  );
}

async function AdminPi() {
  await connection();
  if (!(await whoIsAdmin(await headers()))) notFound();
  return (
    <AdminShell title="樹莓派" intro={intro}>
      <AdminView model={piModel()} />
    </AdminShell>
  );
}
