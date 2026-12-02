import { Suspense } from "react";
import PageShell from "@/components/layout/PageShell";
import Phrase from "@/components/ui/Phrase";
import RomajiTool from "@/components/tools/RomajiTool";
import ToolNote from "@/components/tools/ToolNote";
import ToolFaq from "@/components/tools/ToolFaq";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import type { Locale } from "@/lib/i18n/config";
import { toolPath, toolUiEn } from "@/lib/tools/tool-en";

// 中英文頁共用的畫面（2026-12-02）
const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";
const SRC = "https://www.ezairyu.mofa.go.jp/passport/hebon.html";

export default function RomajiView({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  return (
    <PageShell
      narrow
      locale={locale}
      backHref={toolPath(locale, "/tools")}
      backLabel={en ? toolUiEn.backToTools : "返回小工具"}
      eyebrow="Tools · Romaji"
      title={en ? "Japanese Name to Romaji" : <Phrase>羅馬字轉換：護照英文名</Phrase>}
      intro={en ? "Type a name in hiragana or katakana to get the passport spelling (all caps), standard Hepburn and Kunrei-shiki side by side." : "輸入日文假名，同時看到護照式（全大寫）、標準ヘボン式、訓令式三種拼法，辦護照、訂機票填英文名用。"}
    >
      <ToolJsonLd href="/tools/romaji" locale={locale} />
      <Suspense fallback={<div className="min-h-[420px] sm:min-h-[360px]" />}>
        <RomajiTool locale={locale} />
      </Suspense>
      <ToolFaq href="/tools/romaji" locale={locale} />
      <ToolNote href="/tools/romaji" locale={locale}>
        {en ? (
          <>
            <p>
              The passport column follows the Ministry of Foreign Affairs&apos; Hepburn table:{" "}
              <a href={SRC} className={link} target="_blank" rel="noopener noreferrer">
                romanization table for passports (in Japanese)
              </a>
              . Long vowels are not written, n before B, M or P becomes M, and a doubled consonant repeats the consonant (T before CHI sounds). Spellings such as OH or OO for long vowels must be requested at the passport office in advance and may not be approved, so the tool does not produce them.
            </p>
            <p>
              Where the table is silent, the tool uses common practice, and the page says so: whether an apostrophe is added after n before a vowel (the passport column writes none), and how foreign-sound kana such as ファ or ティ are spelled. Kanji cannot be converted directly because one kanji has several readings; type the registered reading. Nothing you type leaves your browser.
            </p>
          </>
        ) : (
          <>
            <p>
              護照式欄位照外務省的ヘボン式表：
              <a href={SRC} className={link} target="_blank" rel="noopener noreferrer">
                ヘボン式ローマ字綴方表
              </a>
              。長音不寫、B／M／P 前面的「ん」寫 M、促音重複子音（「ち」系前面寫 T）。想把長音寫成 OH、OO 要事前向旅券窗口申請，不一定通過，所以工具不處理。
            </p>
            <p>
              外務省表上沒寫的部分，工具照一般慣例輸出：「ん」後面接母音時要不要加撇號（護照式不加）、ファ、ティ 這類外來語假名的拼法。漢字無法直接轉，因為一個字有好幾種念法，請輸入本人登記的讀音。輸入的內容不會離開你的瀏覽器。
            </p>
          </>
        )}
      </ToolNote>
    </PageShell>
  );
}
