import PageShell from "@/components/layout/PageShell";
import ToolFaq from "@/components/tools/ToolFaq";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import MoreTools from "@/components/tools/MoreTools";
import { RelatedPostsForTool } from "@/components/content/RelatedLinks";
import Tabs from "@/components/ui/Tabs";
import CspView from "@/components/tools/pages/CspView";
import TunnelConfigView from "@/components/tools/pages/TunnelConfigView";
import TaskXmlView from "@/components/tools/pages/TaskXmlView";
import Ps1EncodingView from "@/components/tools/pages/Ps1EncodingView";
import TailwindVarsView from "@/components/tools/pages/TailwindVarsView";
import type { Locale } from "@/lib/i18n/config";
import { toolPath, toolUiEn } from "@/lib/tools/tool-en";

// 自架網站檢查（2026-12-02 小工具整併，使用者：「小工具可以合併的盡量合併」）：
// 原本 CSP 標頭解讀、Cloudflare Tunnel 設定檢查、排程工作 XML、PowerShell 亂碼、Tailwind v4 變數是五個獨立頁，
// 都是「我自己架這個網站踩過的坑」做成的檢查表，合成一頁五個分頁；舊網址轉到這裡的 #<舊網址最後一段>（next.config.ts）。
// 常見問答五份併成一份（只輸出一個 FAQPage）。各分頁的畫面在 pages/*View.tsx 的 embedded 模式
export default function ServerChecksView({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  return (
    <PageShell
      narrow
      locale={locale}
      backHref={toolPath(locale, "/tools")}
      backLabel={en ? toolUiEn.backToTools : "返回小工具"}
      eyebrow="Tools · Self-hosting Checks"
      title={en ? "Self-hosting Checks" : <>自架網站檢查</>}
      intro={
        en
          ? "Five checks from running this very site: CSP headers, Cloudflare Tunnel config, Windows scheduled-task XML, PowerShell script encoding and Tailwind v4 variables. Paste or drop it in; it's checked in your browser."
          : "自己架網站踩過的五個坑做成的檢查表：CSP 標頭、Cloudflare Tunnel 設定、Windows 排程工作 XML、PowerShell 腳本編碼、Tailwind v4 變數。貼上或拖進來，在你的瀏覽器裡檢查。"
      }
    >
      <ToolJsonLd href="/tools/csp" locale={locale} />
      <Tabs
        syncHash
        label={en ? "Self-hosting checks" : "自架網站檢查"}
        items={[
          { key: "csp", label: "CSP", labelEn: "CSP", panel: <CspView locale={locale} embedded /> },
          { key: "tunnel-config", label: "Tunnel", labelEn: "Tunnel", panel: <TunnelConfigView locale={locale} embedded /> },
          { key: "task-xml", label: en ? "Task XML" : "排程 XML", labelEn: "Task XML", panel: <TaskXmlView locale={locale} embedded /> },
          { key: "ps1-encoding", label: en ? "PS1 BOM" : "PS1 亂碼", labelEn: "PS1 BOM", panel: <Ps1EncodingView locale={locale} embedded /> },
          { key: "tailwind-v4-vars", label: "Tailwind v4", labelEn: "Tailwind v4", panel: <TailwindVarsView locale={locale} embedded /> },
        ]}
      />
      <ToolFaq href="/tools/csp" locale={locale} />
      <RelatedPostsForTool href="/tools/csp" locale={locale} />
      <MoreTools />
    </PageShell>
  );
}
