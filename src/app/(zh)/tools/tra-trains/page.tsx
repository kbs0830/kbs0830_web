import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import TraTrains from "@/components/tools/TraTrains";
import ToolNote from "@/components/tools/ToolNote";
import ToolFaq from "@/components/tools/ToolFaq";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import { OWNER_NAME } from "@/lib/site/site";

// 台鐵小工具（2026-12-02）：資料、出處與判讀規則在 lib/tra/；畫面在 components/tools/TraTrains.tsx
export const metadata: Metadata = withShare({
  title: `台鐵列車辨識：自強號、莒光號、區間車怎麼分 · TRA Train Types — ${OWNER_NAME}`,
  description: "回答幾個問題判斷是台鐵哪一種車：自強號（EMU3000、普悠瑪、太魯閣、推拉式）、莒光號、區間車、區間快車、觀光列車，附外觀、座位、停靠與車次特徵總表。",
  alternates: { canonical: "/tools/tra-trains" },
});

export default function TraTrainsPage() {
  return (
    <PageShell narrow
      backHref="/tools"
      backLabel="返回小工具"
      eyebrow="Tools · TRA"
      title={<>台鐵列車辨識</>}
      intro="月台上進站的這班車是自強、莒光還是區間？回答幾個問題判斷車種，下面有每一種車的外觀、座位、停靠和車次特徵。"
    >
      <ToolJsonLd href="/tools/tra-trains" />
      <TraTrains />
      <ToolFaq href="/tools/tra-trains" />
      <ToolNote href="/tools/tra-trains">
        <p>
          車種資料來自中文維基百科條目：<a href="https://zh.wikipedia.org/wiki/自強號列車" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">自強號列車</a>、<a href="https://zh.wikipedia.org/wiki/莒光號列車" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">莒光號列車</a>、<a href="https://zh.wikipedia.org/wiki/臺鐵區間車" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">臺鐵區間車</a>，
          以及 TEMU1000（太魯閣）、TEMU2000（普悠瑪）、EMU3000、推拉式自強號、EMU700、鳴日號、藍皮解憂號各車型條目（2026-12-02 讀取，CC BY-SA 4.0）。<strong>這不是台鐵官方文件</strong>，只寫條目裡有講的外觀與規格。
        </p>
        <p>
          這個頁面<strong>沒有放照片</strong>：我沒有可以自己使用的車輛照片，所以用文字描述外觀。塗裝會因改色、彩繪活動而不同，車種請以車票上的「車種」欄與<a href="https://www.railway.gov.tw/" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">台鐵官網</a>時刻表為準。
          想用車次判斷，到<a href="/tools/tra-train-numbers" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">台鐵車次秘密</a>。
        </p>
      </ToolNote>
    </PageShell>
  );
}
