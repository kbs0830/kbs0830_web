import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import TaskXmlView from "@/components/tools/pages/TaskXmlView";
import { OWNER_NAME } from "@/lib/site/site";

// Windows 工作排程器 XML 解讀（2026-12-02）
export const metadata: Metadata = withShare({
  title: `Windows 工作排程器 XML 解讀｜72 小時上限、schtasks — ${OWNER_NAME}`,
  description: "貼上工作排程器匯出的 XML（或 schtasks /query /xml），翻成白話：觸發時間、執行什麼、以誰的身分；標出沒寫 ExecutionTimeLimit 的 72 小時上限、電池、相對路徑等容易踩的設定。不上傳。",
  alternates: { canonical: "/tools/task-xml" },
});

export default function Page() {
  return <TaskXmlView />;
}
