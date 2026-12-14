import type { Metadata } from "next";
import DemoShell from "@/features/admin/components/DemoShell";
import { ReportsBody } from "@/features/admin/components/ReportsView";
import { demoFeedback, demoGsc, demoGscIndex, demoPostTitles, demoReport } from "@/features/admin/lib/demo-reports";
import { demoMail } from "@/features/admin/lib/demo-data";

// 訪客參觀 · 報表（TODO G4；2026-11-29 補上真的畫面）：跟真的後台同一份畫面（ReportsBody），資料是編的（features/admin/lib/demo-reports.ts）。
export const metadata: Metadata = { title: "報表" };

export default function Page() {
  return (
    <DemoShell title="報表" intro="日報、週報、月報：訪客、流量、維運、雷達、機場。這裡是一份週報的範例。">
      <ReportsBody
        period="week"
        range={demoReport.range}
        r={demoReport}
        gsc={demoGsc}
        gscIndex={demoGscIndex}
        postTitles={demoPostTitles}
        feedback={demoFeedback}
        mail={demoMail}
        base="/demo/admin/reports"
        demo
      />
    </DemoShell>
  );
}
