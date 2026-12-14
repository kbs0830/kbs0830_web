import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { headers } from "next/headers";
import { notFound, permanentRedirect } from "next/navigation";
import { whoIsAdmin } from "@/features/admin/lib/auth";

// 站長後台 · 寄信（TODO A1）→ 2026-12-14 併進報表頁的「寄信」段（使用者：「照建議」）。
// 舊網址（書籤、warm-up、週報信裡的連結）不能 404：站長轉到 /admin/reports#rep-mail；外面的人照舊 404（先驗身分再轉，不透露後台有這頁）。
// 不用 next.config 的 redirects()：那一層在 proxy 門禁之前跑，外部請求也會拿到 308。
export const metadata: Metadata = { title: "寄信" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <ToReports />
    </Suspense>
  );
}

async function ToReports() {
  await connection();
  if (!(await whoIsAdmin(await headers()))) notFound();
  return permanentRedirect("/admin/reports#rep-mail");
}
