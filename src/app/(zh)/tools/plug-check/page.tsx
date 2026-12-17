import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { withShare } from "@/shared/site/share-meta";
import PageShell from "@/shared/layout/PageShell";
import PlugCheck from "@/features/plug-check/components/PlugCheck";
import { RelatedPostsForTool } from "@/features/blog/components/RelatedLinks";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import { OWNER_NAME } from "@/shared/site/site";

// 2026-11-30：出國電器相容檢查，判斷邏輯在 features/plug-check/lib/plug-check.ts（有單元測試）
export const metadata: Metadata = withShare({
  title: `吹風機、筆電、電鍋能帶去日本用嗎？台灣電器電壓插頭檢查 · Plug Check — ${OWNER_NAME}`,
  description: "台灣電器帶去日本能用嗎？吹風機、離子夾、筆電、手機快充、電動牙刷、電鍋等常見電器點一下就看答案。也能選要去的地方（日本東西日本頻率不同）、電器標示的電壓跟頻率、插頭型號，馬上告訴你要不要變壓器或轉接頭，吹風機這類電熱器具功率會變多少。",
  alternates: { canonical: "/tools/plug-check" },
});

export default function Page() {
  return (
    <PageShell narrow backHref="/tools" backLabel="返回小工具" eyebrow="Tools · Plug Check" title={<>出國電器相容檢查</>} intro="日本是 100V，台灣是 110V。吹風機、筆電、電鍋能不能帶去？先點電器看答案，再用標示詳細判斷。">
      <ToolJsonLd href="/tools/plug-check" />
      <p className="text-xs font-light text-(--muted)">資料性質：各地標稱電壓與頻率（官方規定值，沒有查證日期）＋經驗法則判斷，不是安規認證。</p>
      {/* 佔位高度＝工具載入後的實際高度（手機 411px／桌機 1280px 量的，上限 900px）：原本 min-h-[420px] 太矮，A21s 上工具出現時把下面的說明往下推（2026-11-30，CLS 最高 0.081） */}
      <Suspense fallback={<div className="min-h-[900px] sm:min-h-[886px]" />}>
        <PlugCheck />
      </Suspense>
      <ToolFaq href="/tools/plug-check" />
      <ToolNote related={<RelatedPostsForTool href="/tools/plug-check" inFold />}>
        <p>
          各地數字是標稱值：台灣 110V／60Hz、日本 100V（東日本 50Hz、西日本 60Hz，大致以新潟縣糸魚川到靜岡縣一帶為界）。判斷用的是經驗法則：電壓差 5% 內正常、10% 內可用但電熱器具的功率跟電壓的平方成正比（110V 電器插日本 100V 剩約 83%）、超過 10% 不要直接插。
          這不是安規認證，高瓦數電熱器具（電暖器、電湯匙、電棒夾）出國前請看說明書或問廠商。
        </p>
        <p>
          手機、筆電的充電器多半標 100–240V，只要插頭插得進去就能用。想知道東京、福岡之間的更多差異（時差、飛行時間）可以看{" "}
          <Link href="/tools/airport-distance#arrival" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
            機場距離・抵達時間
          </Link>
          。
        </p>
      </ToolNote>
    </PageShell>
  );
}
