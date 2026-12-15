import type { Metadata } from "next";
import Link from "next/link";
import PageShell from "@/shared/layout/PageShell";
import WidgetBoundary from "@/shared/ui/WidgetBoundary";
import Radar3D from "@/features/radar-3d/components/Radar3D";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 3D 立體雷達（2026-12-15，智聯網期末專題展示：「看起來很厲害像是重新寫一個 radar 網頁，用 3D 化呈現」）。
// 外殼是靜態的（○）；3D 在 client 小島 Radar3D 裡，自己抓 /api/radar/live（公開版有延遲，規則在 scripts/lib/radar-live.js）。
// ⚠️ 隱私：只寫「高雄機場周圍」。不畫接收器、不畫距離圈、不寫涵蓋範圍／最遠距離、不寫行政區或離機場多遠。
export const metadata: Metadata = withShare({
  title: `3D 立體雷達：自家 ADS-B 接收器的飛機航跡 · 3D Radar — ${OWNER_NAME}`,
  description: "用 three.js 把自家 ADS-B 接收器收到的飛機畫成立體雷達：小港機場跑道為中心，看得到起飛爬升、進場下滑，可以拖曳旋轉、點飛機看高度與速度。",
  alternates: { canonical: "/radar/3d" },
});

export default function Radar3DPage() {
  return (
    <PageShell
      backHref="/radar"
      backLabel="返回自家雷達"
      eyebrow="My Radar · 3D"
      title={<>立體雷達 · 3D Radar</>}
      intro="家裡的 ADS-B 接收器收到的飛機，以小港機場跑道為中心畫成立體空域：亮點是飛機、細線是它過去 5 分鐘的航跡，高度可以誇張放大，起飛爬升、進場下滑一眼就看得出來。"
    >
      <WidgetBoundary>
        <Radar3D />
      </WidgetBoundary>

      <section className="mt-14 grid gap-10 text-sm font-light leading-relaxed text-(--muted) sm:grid-cols-2">
        <div>
          <h2 className="mb-3 font-serif text-base text-(--text)">怎麼看 · How to read</h2>
          <ul className="space-y-1.5">
            <li>拖曳旋轉、滾輪或兩指縮放；右鍵（或兩指）拖曳可以平移。</li>
            <li>跑道東西向（09／27），兩端的虛線是進場中心線，往上斜的虛線是 3° 下滑道：降落的飛機會沿著它往下走。</li>
            <li>每架飛機下面的細線是落地線，地面上的淡線是航跡的正投影，對照著看就知道它在爬升還是下降。</li>
            <li>高度預設放大 4 倍：真實比例下 3 萬呎只有 9 公里高，放在幾十公里寬的地圖上幾乎貼地。</li>
          </ul>
        </div>
        <div>
          <h2 className="mb-3 font-serif text-base text-(--text)">資料 · Data</h2>
          <ul className="space-y-1.5">
            <li>來源是自己架在高雄機場周圍的 ADS-B 接收器（樹莓派＋SDR），跟 <Link href="/radar" className="underline underline-offset-4 hover:text-(--accent)">自家雷達</Link> 同一台。</li>
            <li>公開的位置有延遲、座標四捨五入到約 100 公尺；飛機代號每天換一次，不是飛機本身的識別碼。</li>
            <li>地圖固定在小港機場周圍；海岸線來自 Natural Earth、機場跑道來自 OurAirports（皆為公有領域）。</li>
          </ul>
        </div>
      </section>
    </PageShell>
  );
}
