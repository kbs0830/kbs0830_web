import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import TaskXmlView from "@/components/tools/pages/TaskXmlView";
import { OWNER_NAME } from "@/lib/site/site";

// Windows 工作排程器 XML 解讀：英文版
export const metadata: Metadata = withShare({
  title: `Task Scheduler XML Explainer: 72-Hour Limit, schtasks, Triggers — ${OWNER_NAME}`,
  description: "Paste a Windows Task Scheduler XML export (or schtasks /query /xml) and get triggers, actions and run-as account in plain English, with the 72-hour default time limit, battery and relative-path pitfalls flagged. Nothing is uploaded.",
  alternates: { canonical: "/en/tools/task-xml" },
});

export default function Page() {
  return <TaskXmlView locale="en" />;
}
