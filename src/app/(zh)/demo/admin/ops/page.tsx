import type { Metadata } from "next";
import AdminView from "@/features/admin/components/AdminView";
import DemoShell from "@/features/admin/components/DemoShell";
import { demoOps } from "@/features/admin/lib/demo-data";

// 訪客參觀 · 維運（TODO G4）：跟 /admin 同一個畫面，資料是範例
export const metadata: Metadata = { title: "維運" };

export default function Page() {
  return (
    <DemoShell title="維運" intro="部署、重啟、告警、備份。">
      <AdminView model={demoOps} />
    </DemoShell>
  );
}
