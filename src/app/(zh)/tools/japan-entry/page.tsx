import type { Metadata } from "next";
import PageShell from "@/shared/layout/PageShell";
import JapanEntryBody from "@/features/travel-guides/components/JapanEntryBody";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 2026-12-02：內容與官方來源在 features/travel-guides/lib/japan-travel-guides.ts
export const metadata: Metadata = withShare({
  title: `日本入境懶人包｜Visit Japan Web 填寫步驟、免稅額度 — ${OWNER_NAME}`,
  description: "日本入境前的清單：Visit Japan Web 登錄、海關申報、酒菸香水與現金的免稅額度、不能帶的東西。每項附官方來源，標資料更新日。",
  alternates: { canonical: "/tools/japan-entry" },
});

export default function Page() {
  return (
    <PageShell narrow backHref="/tools" backLabel="返回小工具" eyebrow="Tools · Japan Entry Guide" title={<>日本入境懶人包</>} intro="出發前要登錄什麼、帶多少東西不用申報、哪些不能帶。每項都附日本官方來源，可以勾選，進度存在你的手機。">
      <ToolJsonLd href="/tools/japan-entry" />
      <JapanEntryBody />
      <ToolFaq href="/tools/japan-entry" />
      <ToolNote>
        <p>這頁只整理在日本官方頁面（デジタル庁、日本海關）讀到的內容；沒讀到的（逐欄填寫畫面、QR 操作、簽證與電子渡航認證 JESTA 的現況）沒有寫，請以出入國在留管理廳與外務省最新公告為準。規定會變，出發前再看一次官方頁面。</p>
      </ToolNote>
    </PageShell>
  );
}
