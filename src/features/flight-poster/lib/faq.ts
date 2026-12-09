import type { FaqItem } from "@/shared/registry/faq-sources";
import { OURAIRPORTS } from "@/shared/registry/faq-sources";

export const FLIGHT_POSTER_FAQ: FaqItem[] = [
  {
    q: "怎麼把搭過的航線做成海報？",
    a: "貼上搭過的航線（機場代碼），工具畫成一張航線地圖海報，可以下載 PNG 或 SVG。",
  },
  {
    q: "我的航線資料會上傳嗎？",
    a: "不會，資料不上傳，在你的瀏覽器裡畫。",
  },
  {
    q: "海報上的弧線為什麼是彎的？",
    a: "弧線是大圓航線（地球表面最短的路），畫在等距圓柱投影上，所以看起來會彎。機場座標來自 OurAirports。",
    source: OURAIRPORTS,
  },
];
