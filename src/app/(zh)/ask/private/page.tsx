import type { Metadata } from "next";
import Link from "next/link";
import DotList from "@/shared/ui/DotList";
import { withShare } from "@/shared/site/share-meta";
import PageShell from "@/shared/layout/PageShell";
import PrivateDocChat from "@/features/ai/components/PrivateDocChat";
import { OWNER_NAME } from "@/shared/site/site";

// 私有文件問答示範（H8，2026-11-30）：貼一份文件、只根據它回答。後端 /api/chat/private、檢索 features/ai/lib/doc-qa*.ts
export const metadata: Metadata = withShare({
  title: `私有文件問答 · Private docs Q&A — 貼文件、只根據文件回答的本地 AI — ${OWNER_NAME}`,
  description: "貼上一份文件，本地 AI 只根據它回答，並標出依據的段落；文件裡沒寫就明講沒寫。跑在站長自己的桌機上，文件不存檔、不寫紀錄。",
  alternates: { canonical: "/ask/private" },
});

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

export default function PrivateAskPage() {
  return (
    <PageShell
      backHref="/ask"
      backLabel="返回問我"
      eyebrow="Private docs"
      title={<DotList items={["私有文件問答", "Private docs Q&A"]} />}
      intro="貼一份文件，AI 只根據它回答，並標出依據的段落；文件裡沒寫就明講沒寫，不會自己編。這是「資料不出公司的 AI 客服」縮小成一頁的樣子。"
    >
      <PrivateDocChat />
      <div className="mt-16 space-y-2 text-xs text-(--muted) font-light leading-relaxed max-w-3xl">
        <p>
          <strong className="font-normal text-(--text)">這一頁怎麼處理你的文件</strong>
          ：文件只在你按下「問」的那一次請求裡使用，不存檔、不寫提問紀錄（跟{" "}
          <Link href="/ask" className={link}>
            問我
          </Link>{" "}
          不一樣，這裡完全不記）。不過請求會經過 Cloudflare 轉進我的桌機（本站所有頁面都是這樣），所以
          <strong className="font-normal text-(--text)">請不要貼真正機密的內容</strong>。真的要用在公司內部時，會把整套放在你自己的網路裡，連 Cloudflare 都不經過。
        </p>
        <p>
          怎麼運作：文件切成小段 → 用 embedding 模型（embeddinggemma）加關鍵字找出最相關的 1～3 段 → 只把這幾段交給本地的 Gemma 3（4B）回答。
          一段都找不到時，連模型都不呼叫，直接回「文件裡沒有找到」。小模型偶爾會答錯，以畫面下方標出的段落原文為準。
        </p>
        <p>
          限制：文件最多 6,000 字、同時只處理一個人，每個人 10 分鐘最多 8 次（示範版）。想了解怎麼做成你的版本，看{" "}
          <Link href="/#contact" className={link}>
            Contact
          </Link>
          。
        </p>
      </div>
    </PageShell>
  );
}
