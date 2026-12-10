import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { CredentialNotFound, CredentialPublicDetail } from "@/features/credentials/components/CredentialsPublicView";
import { findPublicCredential } from "@/features/credentials/lib/public-credentials";
import { OWNER_NAME } from "@/shared/site/site";
import LoadingBlock from "@/shared/ui/LoadingBlock";
import PageShell from "@/shared/layout/PageShell";

// 單一證照的驗證頁（2026-12-10）：/credentials/<10 碼隨機 ID>，只顯示 名稱、日期、發證單位、類別。
// 網址靠隨機 ID（不是證照 id）；不進 sitemap、noindex（清單頁才是入口）。
// 標題不放證照名：這裡讀不到資料（動態參數要在 <Suspense> 裡才能 await），而且也不用把名稱送進搜尋結果。
// 不加 canonical：noindex 的頁面不需要，而且 generateMetadata 要 await params 會變成整頁擋住（Cache Components）。
// 不存在的 ID 回 200＋「找不到」內容（串流外殼先出去、狀態碼來不及改）；不在 ensureStatic 範圍，因為資料是現讀的。
// 動態參數（隨機 ID）的路由：根 layout 的 VisitBeacon 用 usePathname()，這種路由沒辦法預先產生外殼，不加這行 build 會失敗（CLIENT_HOOK_DYNAMIC）。
// instant = false＝允許阻塞：請求進來才渲染整頁。驗證頁只有拿到連結的人會開，資料本來就是現讀的，沒有影響（2026-12-10 build 實測）。
export const instant = false;

export const metadata: Metadata = {
  title: `證照驗證 · Credential — ${OWNER_NAME}`,
  robots: { index: false, follow: true },
};

type Props = { params: Promise<{ id: string }> };

export default function CredentialVerifyPage({ params }: Props) {
  return (
    <Suspense fallback={<PageShell eyebrow="證照驗證 · Credential" title="證照驗證" narrow><LoadingBlock minHeight={240} /></PageShell>}>
      <VerifyContent params={params} />
    </Suspense>
  );
}

async function VerifyContent({ params }: Props) {
  const { id } = await params;
  await connection();
  const item = findPublicCredential(id);
  return item ? <CredentialPublicDetail item={item} /> : <CredentialNotFound />;
}
