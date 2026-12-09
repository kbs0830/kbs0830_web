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

// 2026-12-02 小工具整併：「羅馬字轉換」（/tools/romaji）再併進來當第三個分頁 #romaji，舊網址在 next.config.ts 轉過來。
// 日文漢字（2026-11-30 合併，使用者選了「日文漢字合成一個」）：原本「繁體→日文漢字」（TODO J7）跟「N5 漢字卡片」（J8）是兩頁，
// 都是學日文漢字用。合成一頁兩個分頁；/tools/kanji-n5 轉到這裡的 #n5（next.config.ts）。計算全部在瀏覽器，邏輯在 features/kanji-jp/lib/
export const metadata: Metadata = withShare({
  // 2026-12-09 流量第二輪①：搜尋字最多的是「發 日文」（排第 9～10 名），舊標題 40 字被截斷、→ 縮短；Gemini 提醒標題直接寫「発」會變零點擊，改成「怎麼寫、怎麼唸？」＋其他字的例子，N5／羅馬字留在 description
  title: "發 日文怎麼寫、怎麼唸？台日寫法不同的漢字對照（學→学、鐵→鉄）",
  description: "學→学、鐵→鉄：輸入一個字或點常見 100 字，看日文寫法、讀音跟例詞；整段繁體中文也能一次換成日文寫法（200 多組）。另有 N5 漢字每日卡片，以及日文姓名假名轉羅馬字（護照式、ヘボン式、訓令式）。",
  alternates: { canonical: "/tools/kanji-jp" },
});

export default function Page() {
  return (
    <PageShell narrow
      backHref="/tools"
      backLabel="返回小工具"
      eyebrow="Tools · Kanji"
      title={<>日文漢字・羅馬字</>}
      intro="輸入一個字就知道日文怎麼寫、怎麼唸，例如「發」寫成「発」。台灣人學日文，最容易寫錯的是寫法不一樣的字；最該先背的是 N5 那一百個。我自己的日語程度是 N5 学習中，這兩個都是我拿來複習的；日文名字轉羅馬字（護照英文名）在第三個分頁。"
    >
      <ToolJsonLd href="/tools/kanji-jp" />
      <Tabs
        syncHash
        label="日文漢字"
        panelClassName="[&:not([hidden])]:min-h-[360px]"
        items={[
          { key: "jp", label: "繁體→日文寫法", labelEn: "Shinjitai", panel: <KanjiJp /> },
          { key: "n5", label: "N5 每日卡片", labelEn: "N5 cards", panel: <KanjiN5 /> },
          { key: "romaji", label: "羅馬字", labelEn: "Romaji", panel: <RomajiPanel /> },
        ]}
      />
      <ToolFaq href="/tools/kanji-jp" />
      <ToolNote>
        <p>
          <strong className="font-normal text-(--text)">繁體→日文寫法：</strong>上方「常見 100 字」依文化庁「常用漢字表」（2010）對照台灣教育部標準字體的繁體字形，讀音只列常用的音讀、訓讀，例詞挑日常看板與地名；下方整段轉換只收台灣繁體跟日本常用漢字寫法不同的字（200 多組）。一個字在日文有好幾種對應、要看意思的（例如「著／着」「預／予」）不收，避免換錯。
          這是字形對照，不是翻譯：「車站」換完還是「車站」，日文會說「駅」。
        </p>
        <p>
          <strong className="font-normal text-(--text)">N5 每日卡片：</strong>收的是 N5 範圍常見漢字的主要讀法，不是全部讀法（例如「日」只列「ニチ・ジツ／ひ・か」）；意思用台灣常用說法。標成「會了」的字只存在你的瀏覽器。
        </p>
      </ToolNote>
    </PageShell>
  );
}
