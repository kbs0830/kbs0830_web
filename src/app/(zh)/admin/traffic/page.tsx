import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { whoIsAdmin } from "@/features/admin/lib/auth";
import AdminShell from "@/features/admin/components/AdminShell";
import AdminView from "@/features/admin/components/AdminView";
import NotMeToggle from "@/features/stats/components/NotMeToggle";
import SectionHeading from "@/shared/ui/SectionHeading";
import LoadingBlock from "@/shared/ui/LoadingBlock";
import PageShell from "@/shared/layout/PageShell";
import { trafficModel } from "@/features/admin/lib/views";

// 站長後台 · 流量（TODO A1）：公開的 /stats 看不到的細節（未過濾流量、爬蟲、404），資料跟週報同一份 buildReport
// 資料在 features/admin/lib/views.ts、畫面在 AdminView（訪客參觀 /demo/admin 共用同一個畫面，TODO G4）
export const metadata: Metadata = { title: "流量" };

const intro = "這週（週一起）公開的 /stats 看不到的細節：未過濾流量、爬蟲、404。";

export default function Page() {
  return (
    <Suspense fallback={<PageShell compact eyebrow="站長後台 · Admin" title="流量" intro={intro}><LoadingBlock /></PageShell>}>
      <AdminTraffic />
    </Suspense>
  );
}

async function AdminTraffic() {
  await connection();
  if (!(await whoIsAdmin(await headers()))) notFound();
  return (
    <AdminShell title="流量" intro={intro}>
      <AdminView model={trafficModel()} />
      <section className="mt-12 mb-4">
        <SectionHeading en="Exclude this browser">不計入自己</SectionHeading>
        <NotMeToggle />
      </section>
    </AdminShell>
  );
}
