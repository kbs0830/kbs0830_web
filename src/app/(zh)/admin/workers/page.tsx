import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { whoIsAdmin } from "@/features/admin/lib/auth";
import AdminShell from "@/features/admin/components/AdminShell";
import WorkersBoard from "@/features/admin/components/WorkersBoard";
import LoadingBlock from "@/shared/ui/LoadingBlock";
import PageShell from "@/shared/layout/PageShell";

// 站長後台 · 工人看板（2026-12-02）：總機派出去的工人做到哪。資料由 client 每 15 秒向 /api/admin/workers 抓。
export const metadata: Metadata = { title: "工人看板" };

const intro = "總機派出去的工人、git 進度、測試排隊、部署。每 15 秒自動更新。";

export default function Page() {
  return (
    <Suspense fallback={<PageShell compact eyebrow="站長後台 · Admin" title="工人看板" intro={intro}><LoadingBlock /></PageShell>}>
      <AdminWorkers />
    </Suspense>
  );
}

async function AdminWorkers() {
  await connection();
  if (!(await whoIsAdmin(await headers()))) notFound();
  return (
    <AdminShell title="工人看板" intro={intro}>
      <WorkersBoard />
    </AdminShell>
  );
}
