import { Suspense } from "react";
import AreaConverter from "@/components/tools/AreaConverter";
import PageShell from "@/components/layout/PageShell";
import ToolNote from "@/components/tools/ToolNote";
import ToolFaq from "@/components/tools/ToolFaq";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import type { Locale } from "@/lib/i18n/config";
import { toolPath, toolUiEn } from "@/lib/tools/tool-en";

// 中英文頁共用的畫面（2026-12-02 英文版）。2026-11-29：坪・畳・㎡ 換算，邏輯在 lib/tools/area.ts（有單元測試）
export default function AreaView({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  return (
    <PageShell
      narrow
      locale={locale}
      backHref={toolPath(locale, "/tools")}
      backLabel={en ? toolUiEn.backToTools : "返回小工具"}
      eyebrow="Tools · Area"
      title={en ? "Tsubo / Tatami / m² Converter" : <>坪・畳・㎡ 換算</>}
      intro={en ? "Japanese listings say \"6 tatami\", Taiwanese ones say tsubo. Convert both to the same unit to compare." : "日本租屋寫「6畳」、台灣寫「坪」，換成同一個單位才好比。"}
    >
      <ToolJsonLd href="/tools/area" locale={locale} />
      {/* 佔位高度＝工具載入後的實際高度（手機 411px／桌機 1280px 量的，上限 900px）：原本 min-h-[360px] 太矮，A21s 上工具出現時把下面的說明往下推（2026-11-30，CLS 最高 0.081） */}
      <Suspense fallback={<div className="min-h-[571px] sm:min-h-[360px]" />}>
        <AreaConverter locale={locale} />
      </Suspense>
      <ToolFaq href="/tools/area" locale={locale} />
      <ToolNote locale={locale}>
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
      </ToolNote>
    </PageShell>
  );
}
