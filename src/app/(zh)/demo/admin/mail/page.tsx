import type { Metadata } from "next";
import AdminView from "@/features/admin/components/AdminView";
import DemoShell from "@/features/admin/components/DemoShell";
import { demoMail } from "@/features/admin/lib/demo-data";

// 訪客參觀 · 寄信（TODO G4）：跟 /admin 同一個畫面，資料是範例
export const metadata: Metadata = { title: "寄信" };

export default function Page() {
  return (
    <DemoShell title="寄信" intro="週報、月報寄到通知信箱的紀錄。">
      <AdminView model={demoMail} />
    </DemoShell>
  );
}
