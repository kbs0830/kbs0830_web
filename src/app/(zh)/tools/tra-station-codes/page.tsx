import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import TraStationCodes from "@/components/tools/TraStationCodes";
import ToolNote from "@/components/tools/ToolNote";
import ToolFaq from "@/components/tools/ToolFaq";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import { OWNER_NAME } from "@/lib/site/site";

// 台鐵小工具（2026-12-02）：資料、出處與判讀規則在 lib/tra/；畫面在 components/tools/TraStationCodes.tsx
export const metadata: Metadata = withShare({
  title: `認識台鐵注音符號：車站注音電報略號查詢 · TRA Station Codes — ${OWNER_NAME}`,
  description: "台鐵的注音電報略號（國音電碼）：輸入站名查略號、輸入注音反查站名，附全部車站依路線的清單與資料出處。臺北是ㄊㄞ、臺中是ㄊㄓ。",
  alternates: { canonical: "/tools/tra-station-codes" },
});

export default function TraStationCodesPage() {
  return (
    <PageShell narrow
      backHref="/tools"
      backLabel="返回小工具"
      eyebrow="Tools · TRA"
      title={<>認識台鐵注音符號</>}
      intro="台鐵老員工之間流傳的注音略號：臺北是ㄊㄞ、臺中是ㄊㄓ、高雄是ㄍㄠ。輸入站名查略號，或輸入注音反查是哪一站。"
    >
      <ToolJsonLd href="/tools/tra-station-codes" />
      <TraStationCodes />
      <ToolFaq href="/tools/tra-station-codes" />
      <ToolNote href="/tools/tra-station-codes">
        <p>
          「國音電報」是台鐵專用的電報編碼，用注音符號當代號，是為了取代日治時期的日語假名電碼、讓受日本教育的員工容易上手；現在已廢止，但內部傳真仍不時看得到，貨車側面的諸元記號也還用得到（出處：<a href="https://zh.wikipedia.org/wiki/國音電報" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">中文維基百科〈國音電報〉</a>）。
          電報紙是橫式，所以「ㄧ」習慣寫成「丨」，輸入時兩種都可以。
        </p>
        <p>
          <strong>台鐵沒有公開官方的略號表</strong>。這裡的車站略號來自<a href="https://zh.wikiversity.org/wiki/台灣鐵路車站代碼對照表" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">維基學院〈台灣鐵路車站代碼對照表〉</a>（CC BY-SA 4.0，2026-12-02 擷取，社群整理），
          我用維基百科〈國音電報〉的主要車站列表核對了臺北、臺中、臺南、臺東、基隆、七堵、彰化、高雄、花蓮 9 站，結果一致；其餘沒有逐站核對，請當參考。
          來源表標示 N/A（沒有略號）的站，這裡顯示「—」，多半是較晚設立的車站；已廢止的站、號誌站不收。
        </p>
      </ToolNote>
    </PageShell>
  );
}
