import type { Metadata } from "next";
import DotList from "@/shared/ui/DotList";
import { withShare } from "@/shared/site/share-meta";
import PolicyPage, { Code, Ext, In, type PolicySection } from "@/features/policies/components/PolicyPage";
import BulletList from "@/shared/ui/BulletList";
import { OWNER_NAME } from "@/shared/site/site";

// AI 使用說明（2026-11-29）。對照：/ask＝api/chat（Ollama gemma3:4b，features/ai/lib/ollama.ts 的 CHAT_MODEL）＋features/ai/lib/retrieve.ts、
// 語意搜尋＝api/search（embeddinggemma）、雷達日報＝features/radar/lib/radar-report.ts、Claude Code＝features/seo/lib/page-content.ts 的 /uses 說明、
// AI 爬蟲＝app/robots.ts（只擋 /go/、/radar/live）、llms.txt、Markdown 版（next.config.ts 的 rewrites）、/mcp。
// 「文章」那一條寫的是實際流程（AI 依操作紀錄起草、站長在後台審過才發布）：使用者 2026-11-30 決定照實公開，不要拿掉。
// 換模型（OLLAMA_MODEL／OLLAMA_EMBED_MODEL）要回來改模型名稱。
export const metadata: Metadata = withShare({
  title: `AI 使用說明 · AI — ${OWNER_NAME}`,
  description: `${OWNER_NAME} 個人網站哪裡用了 AI：「問我」跟語意搜尋跑在站長電腦上的本地模型、雷達日報、用 Claude Code 開發；提問會不會拿去訓練、AI 爬蟲可以怎麼讀這個網站。`,
  alternates: { canonical: "/ai" },
});

const sections: PolicySection[] = [
  {
    id: "on-site",
    zh: "你在網站上會碰到的 AI",
    en: "AI you'll meet here",
    body: (
      <>
        <p>
          這三個功能都跑在<strong className="font-normal">站長自己電腦的顯示卡上</strong>（用 Ollama 執行開放模型），不呼叫雲端的 AI 服務：
        </p>
        <BulletList
          items={[
            <>
              <strong className="font-normal"><In href="/ask">問我</In></strong>：用 Google 的開放模型 Gemma 3（4B，約 40 億參數的小模型）回答。回答前先從網站的作品、文章裡找出相關的段落，答案下面附上來源連結。
              小模型會答錯，也會講得很有自信但其實是編的，請以來源原文為準。
            </>,
            <>
              <strong className="font-normal">語意搜尋</strong>：Ctrl+K 快速跳轉找不到字面上符合的結果、或打開不存在的網址時，用 EmbeddingGemma 找「意思相近」的頁面推薦給你。只比對，不生成文字。
            </>,
            <>
              <strong className="font-normal">雷達日報</strong>：<In href="/radar">自家雷達</In> 每天的兩三句摘要。數字全部由程式先算好，模型只負責寫成句子；寫完會檢查有沒有多出事實以外的數字，不合格就改用固定句型。
            </>,
          ]}
        />
        <p>
          另外，文章可以翻成日文、英文：用的是 Chrome 內建的翻譯功能，翻譯模型由你的瀏覽器下載、在你的裝置上執行，文章文字不會送到這個網站的伺服器，也不會送到其他翻譯服務。不支援的瀏覽器不會出現這個按鈕。
        </p>
      </>
    ),
  },
  {
    id: "your-data",
    zh: "你的資料會不會被拿去用",
    en: "Your data",
    body: (
      <BulletList
        items={[
          "在「問我」打的問題，只存在站長的電腦（先遮掉 email、電話，保留 90 天），用來看大家想知道什麼、哪些題目答得不好、知識庫缺什麼。",
          "這些提問不會自動送給任何 AI 公司，也沒有拿來訓練任何模型。",
          "語意搜尋的搜尋字不另外儲存。",
        ]}
      />
    ),
  },
  {
    id: "how-built",
    zh: "網站是怎麼做出來的",
    en: "How this site is built",
    body: (
      <BulletList
        items={[
          <>
            <strong className="font-normal">程式</strong>：網站的程式、測試、維運腳本，大多是站長跟 Claude Code（Anthropic 的 AI 程式助手）一起寫的；GitHub 上的修改紀錄會標出哪些是一起完成的。用了哪些工具見 <In href="/uses">開発環境</In>。
          </>,
          <>
            <strong className="font-normal">文章</strong>：依實際操作的紀錄（下過的指令、遇到的錯誤訊息、測出來的數字），由 AI 協助整理成文章草稿，站長看過、改過才發布。寫的都是真的做過、測過的事。
          </>,
          "設計方向、要做什麼功能、什麼可以公開，由站長決定。",
        ]}
      />
    ),
  },
  {
    id: "crawlers",
    zh: "給 AI 爬蟲與 AI 工具",
    en: "For AI crawlers & agents",
    body: (
      <>
        <BulletList
          items={[
            <>
              歡迎搜尋引擎跟 AI 爬蟲讀取這個網站。<Code>robots.txt</Code> 只擋了轉址用的 <Code>/go/</Code> 跟直播畫面，其他都開放。
              摘要或引用內容時，請附上原文連結。
            </>,
            <>
              <Ext href="/llms.txt">/llms.txt</Ext>：給 AI 讀的網站摘要。每一頁也有 Markdown 版：網址後面加 <Code>.md</Code>（例如 <Code>/blog.md</Code>），或請求時帶 <Code>Accept: text/markdown</Code>。
            </>,
            <>
              <In href="/developers">公開 API 與 MCP 伺服器</In>：AI 工具可以直接查作品、文章、近況。
            </>,
            <>
              哪些 AI 爬蟲來過、來了幾次，公開在 <In href="/stats">訪客分析</In>（未過濾流量）。
            </>,
          ]}
        />
      </>
    ),
  },
];

export default function AiPage() {
  return (
    <PolicyPage
      href="/ai"
      eyebrow="AI"
      title={<DotList items={["AI 使用說明", "AI"]} />}
      intro="這個網站很多地方用到 AI：給訪客用的、給站長開發用的、給 AI 爬蟲讀的。這頁說明用在哪、用什麼、你的資料會不會被拿去用。"
      updated="2026-11-29"
      summary={[
        "「問我」跟語意搜尋跑在站長電腦上的本地模型，不呼叫雲端 AI。",
        "提問紀錄不會送給 AI 公司，也沒有拿來訓練模型。",
        "網站的程式大多跟 Claude Code 一起寫；文章由 AI 依實際紀錄起草、站長審過才發布。",
        "歡迎 AI 爬蟲來讀，引用請附連結。",
      ]}
      sections={sections}
    />
  );
}
