import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { whoIsAdmin } from "@/features/admin/lib/auth";
import AdminShell from "@/features/admin/components/AdminShell";
import CredentialsView from "@/features/admin/components/CredentialsView";
import { readCredentials } from "@/features/admin/lib/credentials";
import LoadingBlock from "@/shared/ui/LoadingBlock";
import PageShell from "@/shared/layout/PageShell";

// 站長後台 · 證照庫（2026-12-10）：證照、獎狀、研習與志工證明的清單與檔案，資料在 data/credentials/（不進 git）。
// 之後要做公開的認證頁（名稱＋日期＋發證單位）再另外做；這裡只有站長看得到，檔案走 /api/admin/credentials/file。
export const metadata: Metadata = { title: "證照庫", robots: { index: false, follow: false } };

const intro = "證照、競賽、研習、志工、學歷的清單與電子檔。只有站長看得到，檔案不公開。";

export default function Page() {
  return (
    <Suspense fallback={<PageShell compact eyebrow="站長後台 · Admin" title="證照庫" intro={intro}><LoadingBlock /></PageShell>}>
      <AdminCredentials />
    </Suspense>
  );
}

async function AdminCredentials() {
  await connection();
  if (!(await whoIsAdmin(await headers()))) notFound();
  return (
    <AdminShell title="證照庫" intro={intro}>
      <CredentialsView items={readCredentials()} />
    </AdminShell>
  );
}
