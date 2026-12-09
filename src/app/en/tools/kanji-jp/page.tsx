import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import PageShell from "@/shared/layout/PageShell";
import KanjiJp from "@/features/kanji-jp/components/KanjiJp";
import KanjiN5 from "@/features/kanji-jp/components/KanjiN5";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import Tabs from "@/shared/ui/Tabs";
import RomajiPanel from "@/features/kanji-jp/components/RomajiPanel";
import { toolPath, toolUiEn } from "@/shared/registry/tool-en";

// 英文版（2026-12-02）：工具元件跟中文版共用，傳 locale="en"。
// 這個工具本身就是在處理漢字：輸入框預設的繁體字、轉換結果、N5 卡片的漢字都是內容，不是介面——
// 全部標了 lang="zh-Hant"／lang="ja"（e2e/i18n.spec.ts 的漢字檢查跳過這兩種），畫面上的說明文字都是英文。
export const metadata: Metadata = withShare({
  title: "How Is 發 Written in Japanese? Taiwan vs Japan Kanji Differences (發→発, 學→学), N5 Kanji and Romaji",
  description: "Type one character or tap one of 100 common ones to see its Japanese form, readings and an example word. You can also paste Traditional Chinese and see which characters are written differently in Japanese (200+ pairs); copy the result in one click. Plus daily JLPT N5 kanji cards, and a converter from Japanese names in kana to passport, Hepburn and Kunrei-shiki romaji.",
  alternates: { canonical: "/en/tools/kanji-jp" },
});

export default function EnglishKanjiJpPage() {
  return (
    <PageShell
      locale="en"
      narrow
      backHref={toolPath("en", "/tools")}
      backLabel={toolUiEn.backToTools}
      eyebrow="Tools · Kanji"
      title={<>Japanese Kanji and Romaji</>}
      intro="Type a character to see how Japan writes and reads it. For people who read Chinese, the characters that trip you up in Japanese are the ones written differently; the ones to learn first are the hundred in JLPT N5. My own Japanese level is N5 and still studying, and these are the two things I use to review."
    >
      <ToolJsonLd href="/tools/kanji-jp" locale="en" />
      <Tabs
        syncHash
        label="Japanese kanji"
        panelClassName="[&:not([hidden])]:min-h-[360px]"
        items={[
          { key: "jp", label: "Kanji forms", labelEn: "Kanji forms", panel: <KanjiJp locale="en" /> },
          { key: "n5", label: "N5 daily card", labelEn: "N5 daily card", panel: <KanjiN5 locale="en" /> },
          { key: "romaji", label: "Romaji", labelEn: "Romaji", panel: <RomajiPanel locale="en" /> },
        ]}
      />
      <ToolFaq href="/tools/kanji-jp" locale="en" />
      <ToolNote locale="en">
        <p>
          <strong className="font-normal text-(--text)">Traditional Chinese → Japanese forms:</strong> the 100 common characters above follow the Agency for Cultural Affairs&rsquo; Jōyō Kanji List (2010) against Taiwan&rsquo;s standard Traditional forms, with the most common on/kun readings and everyday example words. The passage converter below covers only characters whose Taiwan Traditional form differs from Japan&rsquo;s standard (jōyō) kanji form are covered (200+ pairs). Characters with several possible Japanese equivalents that depend on meaning (for example <span lang="zh-Hant">著</span>/<span lang="ja">着</span> or <span lang="zh-Hant">預</span>/<span lang="ja">予</span>) are left out so the tool does not swap them wrongly.
          This compares character shapes; it is not a translation: <span lang="zh-Hant">車站</span> (&ldquo;train station&rdquo; in Chinese) comes out unchanged, but in Japanese the word is <span lang="ja">駅</span>.
        </p>
        <p>
          <strong className="font-normal text-(--text)">N5 daily card:</strong> the readings are the main ones for the commonly used N5 kanji, not every reading (for example <span lang="ja">日</span> lists only <span lang="ja">ニチ・ジツ</span> and <span lang="ja">ひ・か</span>). Characters you mark as known are saved only in your browser.
        </p>
      </ToolNote>
    </PageShell>
  );
}
