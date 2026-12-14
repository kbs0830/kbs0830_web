import type { Metadata } from "next";
import AdminView from "@/features/admin/components/AdminView";
import DemoShell from "@/features/admin/components/DemoShell";
import { demoOverview } from "@/features/admin/lib/demo-data";

// 訪客參觀 · 總覽（TODO G4）：跟 /admin 同一個畫面，資料是範例
export const metadata: Metadata = { title: "總覽" };

export default function Page() {
  return (
    <DemoShell title="總覽" intro="網站現在的狀況一眼看完。">
      <AdminView model={demoOverview} pages="/demo/admin" />
    </DemoShell>
  );
}
