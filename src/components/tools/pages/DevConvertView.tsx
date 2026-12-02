import PageShell from "@/components/layout/PageShell";
import ToolFaq from "@/components/tools/ToolFaq";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import MoreTools from "@/components/tools/MoreTools";
import { RelatedPostsForTool } from "@/components/content/RelatedLinks";
import Tabs from "@/components/ui/Tabs";
import TimestampView from "@/components/tools/pages/TimestampView";
import EncodeView from "@/components/tools/pages/EncodeView";
import CronView from "@/components/tools/pages/CronView";
import type { Locale } from "@/lib/i18n/config";
import { toolPath, toolUiEn } from "@/lib/tools/tool-en";

// 寫程式時順手的轉換（2026-12-02 小工具整併，使用者：「小工具可以合併的盡量合併」）：
// 原本「時間戳記轉換」「Base64・URL・JWT」「Cron 表達式解讀」是三個獨立頁，都是貼一串東西、在瀏覽器裡翻成人看得懂的樣子，
// 合成一頁三個分頁；舊網址 /tools/encode、/tools/cron 轉到這裡的 #encode、#cron（next.config.ts）。分頁 key＝舊網址最後一段。
// 常見問答三份併成一份（只輸出一個 FAQPage）。各分頁的畫面在 pages/*View.tsx 的 embedded 模式
export default function DevConvertView({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  return (
    <PageShell
      narrow
      locale={locale}
      backHref={toolPath(locale, "/tools")}
      backLabel={en ? toolUiEn.backToTools : "返回小工具"}
      eyebrow="Tools · Dev Converters"
      title={en ? "Timestamp, Base64 & Cron" : <>時間戳記・Base64・Cron</>}
      intro={
        en
          ? "Three things you keep pasting into a search box while coding: what time a Unix timestamp is, what's inside a Base64 string or JWT, and how often a cron expression runs. Everything is processed in your browser."
          : "寫程式時最常貼進搜尋框的三種東西：這串 Unix 時間戳記是幾點、這串 Base64／JWT 裡面寫什麼、這個 Cron 多久跑一次。全部在你的瀏覽器裡處理。"
      }
    >
      <ToolJsonLd href="/tools/timestamp" locale={locale} />
      <Tabs
        syncHash
        label={en ? "Dev converters" : "開發轉換小工具"}
        items={[
          { key: "timestamp", label: en ? "Timestamp" : "時間戳記", labelEn: en ? "Timestamp" : "Timestamp", panel: <TimestampView locale={locale} embedded /> },
          { key: "encode", label: en ? "Base64 / JWT" : "Base64・JWT", labelEn: "Base64 / JWT", panel: <EncodeView locale={locale} embedded /> },
          { key: "cron", label: en ? "Cron" : "Cron 排程", labelEn: "Cron", panel: <CronView locale={locale} embedded /> },
        ]}
      />
      <ToolFaq href="/tools/timestamp" locale={locale} />
      <RelatedPostsForTool href="/tools/timestamp" locale={locale} />
      <MoreTools />
    </PageShell>
  );
}
