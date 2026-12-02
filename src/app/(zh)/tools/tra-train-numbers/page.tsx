import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import TraTrainNumbers from "@/components/tools/TraTrainNumbers";
import ToolNote from "@/components/tools/ToolNote";
import ToolFaq from "@/components/tools/ToolFaq";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import { OWNER_NAME } from "@/lib/site/site";

// 台鐵小工具（2026-12-02）：資料、出處與判讀規則在 lib/tra/；畫面在 components/tools/TraTrainNumbers.tsx
export const metadata: Metadata = withShare({
  title: `台鐵車次秘密：看車次判斷車種、方向 · TRA Train Numbers — ${OWNER_NAME}`,
  description: "輸入台鐵車次，解讀是自強號、莒光號、區間車還是區間快車，順行還是逆行，大概行駛哪個區域。附 2011 年重整後的車次規則總覽與出處。",
  alternates: { canonical: "/tools/tra-train-numbers" },
});

export default function TraTrainNumbersPage() {
  return (
    <PageShell narrow
      backHref="/tools"
      backLabel="返回小工具"
      eyebrow="Tools · TRA"
      title={<>台鐵車次秘密</>}
      intro="111 次、1006 次、5208 次⋯⋯車次上的數字不是隨便編的。輸入車次，看是什麼車、跑哪一帶、順行還是逆行。"
    >
      <ToolJsonLd href="/tools/tra-train-numbers" />
      <TraTrainNumbers />
      <ToolFaq href="/tools/tra-train-numbers" />
      <ToolNote href="/tools/tra-train-numbers">
        <p>
          車次規則是 2011 年 9 月 28 日台鐵全面重整車次時的編號原則。我找得到的公開整理有兩類：一是網友在 PTT RailTimes 版轉述的新車次命名原則（2011-08-13，<strong>不是台鐵官方文件</strong>），
          二是維基百科的 <a href="https://zh.wikipedia.org/wiki/自強號列車" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">自強號列車</a>、<a href="https://zh.wikipedia.org/wiki/莒光號列車" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">莒光號列車</a> 條目（定期列車 3 位數、不定期 4 位數、千位固定 5）與<a href="https://taiwanrailwiki.miraheze.org/wiki/附件:臺鐵區間車" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">臺灣鐵道維基館</a>（區間車依行駛區域編號、跨區以里程較長者為準）。
          條目裡的實際班次（1006、1038、3005 是區間快車，3132 是區間車）跟規則一致。
        </p>
        <p>
          工具只依這些規則判讀，<strong>不連時刻表</strong>，所以不知道某班車現在有沒有開、這次改點有沒有換號。2011 年原則沒有列的號段（例如 6 開頭的 4 位數、8 或 9 開頭的 3 位數）會直接說「原則裡沒有」，不會亂猜。
          要搭車請看<a href="https://www.railway.gov.tw/" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">台鐵官網</a>的時刻表。
        </p>
      </ToolNote>
    </PageShell>
  );
}
