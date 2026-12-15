import { MASCOT_VIEWBOX, mascotSvg, type MascotMood } from "@/shared/site/mascot-svg";

// 吉祥物ピコ Piko（2026-12-16）。Server Component、沒有 JS：SVG 在伺服器產生，動畫全在 globals.css 的 .mascot。
// 純裝飾（aria-hidden），名字要給人看就在呼叫端另外寫字：中日文頁「ピコ Piko」，英文頁只寫 Piko（e2e/i18n.spec.ts 擋英文頁出現漢字）。
// innerHTML 是 mascot-svg.ts 用常數拼出來的，沒有任何外部輸入。
// 動畫只有：整隻上下 2px 呼吸、平常臉每 7 秒眨一次眼（0.1 秒）、睡覺的 zzz 往上飄；prefers-reduced-motion 全部停住。
// 放哪裡（第一批，三家討論＋使用者選）：部落格文末作者欄、/status、404（LostPlane 遊戲畫面外）。不要放導覽列、Hero、全站浮動。
// size＝寬（px，經 --pk-w 給 .mascot，在 @layer components 裡）；要依螢幕換大小就用 className 蓋寬度（例 "w-12 sm:w-16"），高度照比例。
export default function Mascot({ mood = "idle", size = 56, className = "" }: { mood?: MascotMood; size?: number; className?: string }) {
  return (
    <span
      aria-hidden
      data-mascot={mood}
      className={`mascot inline-block shrink-0 align-middle ${className}`}
      style={{ "--pk-w": `${size}px`, aspectRatio: `${MASCOT_VIEWBOX.w} / ${MASCOT_VIEWBOX.h}` } as React.CSSProperties}
      dangerouslySetInnerHTML={{ __html: mascotSvg(mood, { animate: true }) }}
    />
  );
}
