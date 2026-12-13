import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { whoIsAdmin } from "@/features/admin/lib/auth";
import AdminShell from "@/features/admin/components/AdminShell";
import UsageView from "@/features/admin/components/UsageView";
import LoadingBlock from "@/shared/ui/LoadingBlock";
import PageShell from "@/shared/layout/PageShell";
import { readUsage } from "@/features/stats/lib/usage-events";

// 站長後台 · 使用（2026-12-04）：不用 cookie、不帶識別碼，只存每天總數的「匿名使用數據」——捲動漏斗、互動、程式錯誤、停留時間、交通熱門起訖。
// 收集端 features/stats/components/UsageTracker.tsx → /api/events → data/usage-events/<日期>.json（features/stats/lib/usage-events.ts，保留 90 天）。
// 站長自己的看板，訪客參觀（/demo/admin）看不到（nav 的 private）。
export const metadata: Metadata = { title: "使用數據" };

const intro = "訪客怎麼用網站：捲到哪、按了什麼、哪裡出錯、停多久、查了哪些路線。匿名、只有總數、保留 90 天。";

export default function Page() {
  return (
    <Suspense fallback={<PageShell compact eyebrow="站長後台 · Admin" title="使用數據" intro={intro}><LoadingBlock /></PageShell>}>
      <AdminUsage />
    </Suspense>
  );
}

// 讀檔放元件外（Date.now 不能在元件本體呼叫）
function load() {
  return { 7: readUsage(7), 30: readUsage(30) } as const;
}

async function AdminUsage() {
  await connection();
  if (!(await whoIsAdmin(await headers()))) notFound();
  return (
    <AdminShell title="使用數據" intro={intro}>
      <UsageView data={load()} />
    </AdminShell>
  );
}
