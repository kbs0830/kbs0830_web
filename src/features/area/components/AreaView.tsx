import { Suspense } from "react";
import AreaConverter from "@/features/area/components/AreaConverter";
import PageShell from "@/shared/layout/PageShell";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import EraPanel from "@/features/area/components/EraPanel";
import Tabs from "@/shared/ui/Tabs";
import type { Locale } from "@/shared/i18n/config";
import { toolPath, toolUiEn } from "@/shared/registry/tool-en";

// 中英文頁共用的畫面（2026-12-02 英文版）。2026-12-02 小工具整併：「元號・民國・西元換算」（/tools/era）併進來當第二個分頁 #era（都是日本的換算），舊網址在 next.config.ts 轉過來。2026-11-29：坪・畳・㎡ 換算，邏輯在 features/area/lib/area.ts（有單元測試）
export default function AreaView({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  return (
    <PageShell
      narrow
      locale={locale}
      backHref={toolPath(locale, "/tools")}
      backLabel={en ? toolUiEn.backToTools : "返回小工具"}
      eyebrow="Tools · Japan Converter"
      title={en ? "Japan Converter: Tsubo, Tatami, Era Years" : <>日本換算：<span className="whitespace-nowrap">坪・畳・㎡、</span><span className="whitespace-nowrap">令和・民國・西元</span></>}
      intro={en ? "Japanese listings say \"6 tatami\", Taiwanese ones say tsubo; Japanese documents say Reiwa 8, Taiwanese ones the Minguo calendar. Convert each to one unit to compare. The Era tab does the years." : "日本租屋寫「6畳」、台灣寫「坪」；日本文件寫「令和 8 年」、台灣寫民國。換成同一個單位才好比。年份在「元號・民國・西元」分頁。"}
    >
      <ToolJsonLd href="/tools/area" locale={locale} />
      <Tabs
        syncHash
        label={en ? "Japan converter" : "日本換算"}
        items={[
          {
            key: "area",
            label: en ? "Area" : "坪・畳・㎡",
            labelEn: "Area",
            panel: (
              <>
                {/* 佔位高度＝工具載入後的實際高度（手機 411px／桌機 1280px 量的，上限 900px）：原本 min-h-[360px] 太矮，A21s 上工具出現時把下面的說明往下推（2026-11-30，CLS 最高 0.081） */}
                <Suspense fallback={<div className="min-h-[571px] sm:min-h-[360px]" />}>
                  <AreaConverter locale={locale} />
                </Suspense>
                <div className="mt-10 pt-6 border-t border-(--border) text-xs text-(--muted) font-light leading-relaxed space-y-2">
                  {en ? (
                    <>
                      <p>1 tsubo = 400/121 m² (about 3.3058), the same definition in Japan and Taiwan. The size of a tatami mat varies by region: under Japan&apos;s fair-competition code for real-estate ads, 1 tatami counts as at least 1.62 m²; Kyoma, Chukyoma, Edoma and Danchima are the common real-world sizes (approximate).</p>
                      <p>When viewing a place, go by the exclusive floor area (m²) on the floor plan; the tatami count is only a guide. Japanese exclusive area generally excludes the balcony, while Taiwanese tsubo figures often include shared areas, so the two can&apos;t be compared directly (the contract is what counts).</p>
                    </>
                  ) : (
                    <>
                      <p>1 坪 = 400/121 ㎡（約 3.3058），日本跟台灣定義相同。畳（榻榻米）的大小各地不同：日本不動產廣告依公平競爭規約，1 畳以 1.62㎡ 以上計；京間、中京間、江戸間、団地間是常見的實際規格（約略值）。</p>
                      <p>看房時以平面圖標示的「專有面積（㎡）」為準，畳數只是參考；日本的專有面積一般不含陽台，台灣的坪數常含公設，兩邊不能直接比（以合約為準）。</p>
                    </>
                  )}
                </div>
              </>
            ),
          },
          { key: "era", label: en ? "Era years" : "元號・民國・西元", labelEn: en ? "Era years" : "Era", panel: <EraPanel locale={locale} /> },
        ]}
      />
      <ToolFaq href="/tools/area" locale={locale} />
      <ToolNote href="/tools/area" locale={locale}>
        {en ? <p>Both converters run in your browser; nothing you type is uploaded.</p> : <p>兩個換算都在你的瀏覽器裡算，輸入的內容不會上傳。</p>}
      </ToolNote>
    </PageShell>
  );
}
