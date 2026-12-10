import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { CredentialsPublicList, INTRO } from "@/features/credentials/components/CredentialsPublicView";
import { readPublicCredentials } from "@/features/credentials/lib/public-credentials";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";
import LoadingBlock from "@/shared/ui/LoadingBlock";
import PageShell from "@/shared/layout/PageShell";

// 公開的證照與獲獎清單（2026-12-10，使用者：「到時候在公開做一個認證之類的」；方案 A＋B）。
// 只有 名稱、日期、發證單位，每一項一個隨機 ID 的驗證網址 /credentials/<id>；沒有圖檔、證號。
// 資料是 data/credentials/credentials.json 裡標 publicOk: "yes" 且有 publicId 的（不進 git），所以每次請求現讀：
// Shell＋Suspense＋connection()（Cache Components；同 /radar）。沒有英文版、沒有 Markdown 版（Markdown 是 build 時產生的，讀不到 data/）。
export const metadata: Metadata = withShare({
  title: `證照與獲獎 · Credentials — ${OWNER_NAME}`,
  description: "證照、競賽獲獎、研習與志工服務的名稱、日期與發證單位；每一項有獨立的驗證網址。",
  alternates: { canonical: "/credentials" },
});

export default function CredentialsPage() {
  return (
    <Suspense fallback={<PageShell eyebrow="證照與獲獎 · Credentials" title="證照與獲獎" intro={INTRO} narrow><LoadingBlock minHeight={480} /></PageShell>}>
      <CredentialsContent />
    </Suspense>
  );
}

async function CredentialsContent() {
  await connection();
  return <CredentialsPublicList items={readPublicCredentials()} />;
}
