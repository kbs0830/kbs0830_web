import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import KanjiJp from "@/components/tools/KanjiJp";
import KanjiN5 from "@/components/tools/KanjiN5";
import ToolNote from "@/components/tools/ToolNote";
import ToolFaq from "@/components/tools/ToolFaq";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import Tabs from "@/components/ui/Tabs";
import { OWNER_NAME } from "@/lib/site/site";

// 日文漢字（2026-11-30 合併，使用者選了「日文漢字合成一個」）：原本「繁體→日文漢字」（TODO J7）跟「N5 漢字卡片」（J8）是兩頁，
// 都是學日文漢字用。合成一頁兩個分頁；/tools/kanji-n5 轉到這裡的 #n5（next.config.ts）。計算全部在瀏覽器，邏輯在 lib/tools/
export const metadata: Metadata = withShare({
  title: `日文漢字對照：繁體轉日文寫法、N5 漢字卡片 — ${OWNER_NAME}`,
  description: "輸入繁體中文，標出日文寫法不同的字（學→学、發→発、鐵→鉄，收錄 200 多組）；另有日檢 N5 常見漢字每日卡片，看音讀、訓讀與中文意思，附 10 題小測驗。",
  alternates: { canonical: "/tools/kanji-jp" },
});

export default function Page() {
  return (
    <PageShell narrow
      backHref="/tools"
      backLabel="返回小工具"
      eyebrow="Tools · Kanji"
      title={<>日文漢字</>}
      intro="台灣人學日文，最容易寫錯的是寫法不一樣的字；最該先背的是 N5 那一百個。我自己的日語程度是 N5 学習中，這兩個都是我拿來複習的。"
    >
      <ToolJsonLd href="/tools/kanji-jp" />
      <Tabs
        label="日文漢字"
        panelClassName="[&:not([hidden])]:min-h-[360px]"
        items={[
          { key: "jp", label: "繁體→日文寫法", labelEn: "Shinjitai", panel: <KanjiJp /> },
          { key: "n5", label: "N5 每日卡片", labelEn: "N5 cards", panel: <KanjiN5 /> },
        ]}
      />
      <ToolFaq href="/tools/kanji-jp" />
      <ToolNote>
        <p>
          <strong className="font-normal text-(--text)">繁體→日文寫法：</strong>只收台灣繁體跟日本常用漢字寫法不同的字（200 多組）。一個字在日文有好幾種對應、要看意思的（例如「著／着」「預／予」）不收，避免換錯。
          這是字形對照，不是翻譯：「車站」換完還是「車站」，日文會說「駅」。
        </p>
        <p>
          <strong className="font-normal text-(--text)">N5 每日卡片：</strong>收的是 N5 範圍常見漢字的主要讀法，不是全部讀法（例如「日」只列「ニチ・ジツ／ひ・か」）；意思用台灣常用說法。標成「會了」的字只存在你的瀏覽器。
        </p>
      </ToolNote>
    </PageShell>
  );
}
