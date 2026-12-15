import Link from "next/link";
import PageShell from "@/shared/layout/PageShell";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import { SITE_URL } from "@/shared/site/site";
import { NE_URL, PDL_URL, STAYS_SOURCE } from "@/features/japan-stays/lib/source";
import { TW_POP } from "@/features/japan-visited/lib/tw-pop";
import VisitedApp from "./VisitedApp";

// 日本 47 都道府縣踏破地圖（2026-12-15，大工具 D）：頁面本體（server）。第一屏就是可以點的地圖（VisitedApp，client）；
// 台灣人視角的底資料（近 12 個月各縣占台灣人泊的比例）在 server 算好傳進去（lib/tw-pop.ts），不把住宿資料檔拖進 client。

const link = "underline underline-offset-2 hover:text-(--accent)";
const A = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className={link}>
    {children}
  </a>
);

export default function VisitedView() {
  const href = "/tools/japan-visited";
  return (
    <PageShell
      narrow={false}
      backHref="/tools"
      backLabel="返回小工具"
      eyebrow="Tools · Japan Visited"
      title={<>日本 47 都道府縣踏破地圖</>}
      intro={<>你去過日本幾個縣？點地圖標出住過、玩過、路過，算踏破率和制霸稱號，再產生一張分享圖。</>}
    >
      <ToolJsonLd href={href} />
      <VisitedApp pop={TW_POP} base={`${SITE_URL}${href}`} />

      <div className="mt-14">
        <ToolFaq href={href} />
      </div>
      <ToolNote href={href}>
        <p>紀錄只存在你的瀏覽器（localStorage），本站伺服器不存；分享連結裡只有 47 縣的狀態（與你填的暱稱）。</p>
        <p>
          台灣人視角：<A href={STAYS_SOURCE.url}>「宿泊旅行統計調査」（観光庁）</A>第 2 次速報 {TW_POP.period} 台灣人延べ宿泊者数，依<A href={PDL_URL}>公共データ利用規約（第1.0版）</A>利用。
          加工註記：本頁由 PINGWEI LI 加總 12 個月、換算成各縣占全日本台灣人泊的比例與名次，不是觀光廳公布的數字。各縣數字與逐月變化見 <Link href="/tools/japan-stays" className={link}>日本住宿熱度地圖</Link>。
        </p>
        <p>
          地圖邊界：<A href={NE_URL}>Natural Earth</A> Admin 1（1:10m，public domain），經簡化；手機版是每縣一樣大的方塊地圖，位置是示意。
        </p>
      </ToolNote>
    </PageShell>
  );
}
