import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { withShare } from "@/shared/site/share-meta";
import PageShell from "@/shared/layout/PageShell";
import JpyExchangeFirst from "@/features/jpy/components/JpyExchangeFirst";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import YenCardPanel from "@/features/jpy/components/YenCardPanel";
import Tabs from "@/shared/ui/Tabs";
import WidgetBoundary from "@/shared/ui/WidgetBoundary";

// 日幣換匯比價（TODO J1，2026-11-24）。頁面外殼靜態；牌價 2026-12-04 起由伺服器在 Suspense 裡先帶進來（JpyExchangeFirst，10 分鐘快取），之後 client 才自己讀 /api/jpy-rate。
// 2026-12-02 小工具整併：「日圓速算卡」（/tools/yen-card）併進來當第二個分頁 #card，舊網址在 next.config.ts 轉過來
export const metadata: Metadata = withShare({
  title: "日幣換台幣｜1000 日幣等於多少台幣？台銀、玉山等 5 家今日牌價與速算卡",
  description: "1000 日幣等於多少台幣？常用金額對照表（¥100～¥100,000，可切換台幣換日幣）；日幣換匯哪家划算？比較台銀、玉山、兆豐、永豐、華南今日現鈔牌價，算出各家能換多少日圓；也能把今天的匯率做成手機桌布速算卡。",
  alternates: { canonical: "/tools/jpy" },
});

export default function JpyToolPage() {
  return (
    <PageShell
      backHref="/tools"
      backLabel="返回小工具"
      eyebrow="Tools · JPY"
      title={<>日幣換匯比價</>}
      intro={<span className="block max-w-3xl">先看常用金額（¥1,000、¥10,000…）要多少台幣；再輸入要換的台幣，比較台灣銀行、玉山、兆豐、永豐、華南今天的日幣牌價，最划算的排在最上面。網址會記住金額，可以直接分享。逛街想快速換算，到「速算卡」分頁存一張手機桌布。</span>}
    >
      <ToolJsonLd href="/tools/jpy" />
      <Tabs
        syncHash
        label="日幣換匯"
        items={[
          {
            key: "compare",
            label: "匯率比價",
            labelEn: "Rate comparison",
            panel: (
              /* 佔位高度＝工具載入後的實際高度（2026-12-07 重排後量：390px 1717、768px 1561、1440px 1116）：原本 min-h-[480px] 太矮，A21s 上工具出現時把下面的說明往下推（2026-11-30，CLS 最高 0.081） */
              <Suspense fallback={<div className="min-h-[1717px] sm:min-h-[1561px] lg:min-h-[1116px]" />}>
                <WidgetBoundary><JpyExchangeFirst /></WidgetBoundary>
              </Suspense>
            ),
          },
          { key: "card", label: "速算卡", labelEn: "Yen card", panel: <div className="max-w-3xl"><YenCardPanel /></div> },
        ]}
      />
      <div className="max-w-3xl">
        <ToolFaq href="/tools/jpy" />
      </div>
      <div className="max-w-3xl"><ToolNote>
        <p>
          牌價是銀行公告的「本行賣出」（你跟銀行買日幣的價格），10 分鐘更新一次；走勢是 Yahoo Finance 的市場中價，用來看現在算便宜還是貴，不是銀行牌價。
          實際換匯以銀行櫃台、網銀當下的價格為準。兆豐、永豐、華南的資料來自各銀行匯率網頁自己用的資料接口（沒有公開的使用條款），每家 10 分鐘抓一次，哪家抓不到就列在最後、標「暫時抓不到」（有上次成功的資料就沿用並標時間）。
        </p>
        <p>
          這個工具是我的課程專題「
          <Link href="/projects/yen-rate-analyzer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
            日圓匯率分析系統
          </Link>
          」的線上版：原作品爬 6 家銀行，網站版最多放 5 家（依當下抓得到的為準，哪家暫時抓不到會列在最後、標「暫時抓不到」）：台銀（官方 CSV）、玉山、兆豐、永豐、華南。國泰、中信、台新、富邦的牌價是網頁用 JS 算出來的或有防爬，我沒找到穩定的資料來源，所以沒放。
        </p>
        <p>
          換好日幣之後：標價算不準看{" "}
          <Link href="/tools/japan-tax" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">日本消費稅計算機</Link>，買多少能退稅看{" "}
          <Link href="/tools/japan-tax#refund" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">日本退稅試算</Link>。
        </p>
      </ToolNote></div>
    </PageShell>
  );
}
