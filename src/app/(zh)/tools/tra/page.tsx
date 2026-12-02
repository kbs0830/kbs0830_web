import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import Tabs from "@/components/ui/Tabs";
import TraTrainNumbers from "@/components/tools/TraTrainNumbers";
import TraStationCodes from "@/components/tools/TraStationCodes";
import TraTrains from "@/components/tools/TraTrains";
import ToolNote from "@/components/tools/ToolNote";
import ToolFaq from "@/components/tools/ToolFaq";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import { OWNER_NAME } from "@/lib/site/site";

// 台鐵小工具（2026-12-02，使用者：「小工具可以合併的盡量合併」）：車次解讀、注音略號、車種辨識合成一頁三個分頁。
// 資料、出處與判讀規則在 lib/tra/；分頁 key＝numbers／codes／trains（網址 #codes 直接開那一頁）
export const metadata: Metadata = withShare({
  title: `台鐵小工具：車次怎麼看、車站注音略號、自強莒光區間車辨識 · Taiwan Railway Guide — ${OWNER_NAME}`,
  description: "三合一台鐵小工具：輸入車次看是自強號、莒光號還是區間車與順逆行；查車站的注音電報略號（臺北ㄊㄞ、臺中ㄊㄓ）；回答幾個問題辨識普悠瑪、太魯閣、EMU3000、推拉式自強號與區間快車。附出處。",
  alternates: { canonical: "/tools/tra" },
});

export default function TraPage() {
  return (
    <PageShell narrow
      backHref="/tools"
      backLabel="返回小工具"
      eyebrow="Tools · TRA"
      title={<>台鐵小工具</>}
      intro="車次上的數字怎麼看、站名旁的注音是什麼、進站的這班是什麼車：三件台鐵的小事，放在同一頁。"
    >
      <ToolJsonLd href="/tools/tra" />
      <Tabs
        label="台鐵小工具"
        panelClassName="[&:not([hidden])]:min-h-[420px]"
        items={[
          { key: "numbers", label: "車次解讀", labelEn: "Numbers", panel: <TraTrainNumbers /> },
          { key: "codes", label: "注音略號", labelEn: "Codes", panel: <TraStationCodes /> },
          { key: "trains", label: "車種辨識", labelEn: "Types", panel: <TraTrains /> },
        ]}
      />
      <ToolFaq href="/tools/tra" />
      <ToolNote href="/tools/tra">
        <p className="text-(--text)">車次</p>
        <p>
          車次規則是 2011 年 9 月 28 日台鐵全面重整車次時的編號原則。我找得到的公開整理有兩類：一是網友在 PTT RailTimes 版轉述的新車次命名原則（2011-08-13，<strong>不是台鐵官方文件</strong>），
          二是維基百科的 <a href="https://zh.wikipedia.org/wiki/自強號列車" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">自強號列車</a>、<a href="https://zh.wikipedia.org/wiki/莒光號列車" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">莒光號列車</a> 條目（定期列車 3 位數、不定期 4 位數、千位固定 5）與<a href="https://taiwanrailwiki.miraheze.org/wiki/附件:臺鐵區間車" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">臺灣鐵道維基館</a>（區間車依行駛區域編號、跨區以里程較長者為準）。
          條目裡的實際班次（1006、1038、3005 是區間快車，3132 是區間車）跟規則一致。
        </p>
        <p>
          工具只依這些規則判讀，<strong>不連時刻表</strong>，所以不知道某班車現在有沒有開、這次改點有沒有換號。2011 年原則沒有列的號段（例如 6 開頭的 4 位數、8 或 9 開頭的 3 位數）會直接說「原則裡沒有」，不會亂猜。
          要搭車請看<a href="https://www.railway.gov.tw/" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">台鐵官網</a>的時刻表。
        </p>
        <p className="text-(--text)">注音略號</p>
        <p>
          「國音電報」是台鐵專用的電報編碼，用注音符號當代號，是為了取代日治時期的日語假名電碼、讓受日本教育的員工容易上手；現在已廢止，但內部傳真仍不時看得到，貨車側面的諸元記號也還用得到（出處：<a href="https://zh.wikipedia.org/wiki/國音電報" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">中文維基百科〈國音電報〉</a>）。
          電報紙是橫式，所以「ㄧ」習慣寫成「丨」，輸入時兩種都可以。
        </p>
        <p>
          <strong>台鐵沒有公開官方的略號表</strong>。這裡的車站略號來自<a href="https://zh.wikiversity.org/wiki/台灣鐵路車站代碼對照表" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">維基學院〈台灣鐵路車站代碼對照表〉</a>（CC BY-SA 4.0，2026-12-02 擷取，社群整理），
          我用維基百科〈國音電報〉的主要車站列表核對了臺北、臺中、臺南、臺東、基隆、七堵、彰化、高雄、花蓮 9 站，結果一致；其餘沒有逐站核對，請當參考。
          來源表標示 N/A（沒有略號）的站，這裡顯示「—」，多半是較晚設立的車站；已廢止的站、號誌站不收。
        </p>
        <p className="text-(--text)">車種</p>
        <p>
          車種資料來自中文維基百科條目：<a href="https://zh.wikipedia.org/wiki/自強號列車" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">自強號列車</a>、<a href="https://zh.wikipedia.org/wiki/莒光號列車" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">莒光號列車</a>、<a href="https://zh.wikipedia.org/wiki/臺鐵區間車" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">臺鐵區間車</a>，
          以及 TEMU1000（太魯閣）、TEMU2000（普悠瑪）、EMU3000、推拉式自強號、EMU700、鳴日號、藍皮解憂號各車型條目（2026-12-02 讀取，CC BY-SA 4.0）。<strong>這不是台鐵官方文件</strong>，只寫條目裡有講的外觀與規格。
        </p>
        <p>
          這個頁面<strong>沒有放照片</strong>：我沒有可以自己使用的車輛照片，所以用文字描述外觀。塗裝會因改色、彩繪活動而不同，車種請以車票上的「車種」欄與<a href="https://www.railway.gov.tw/" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">台鐵官網</a>時刻表為準。
          想用車次判斷，到<a href="#numbers" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">台鐵車次秘密</a>。
        </p>
      </ToolNote>
    </PageShell>
  );
}
