import type { FaqItem } from "@/shared/registry/faq-sources";
import { CEC } from "@/shared/registry/faq-sources";

export const ELECTION_MAP_FAQ: FaqItem[] = [
  {
    q: "台灣歷屆選舉結果在哪裡看？",
    a: "這個工具把縣市長、總統、立委、議員、村里長、公投的政黨版圖與投票率畫成地圖，點進每個縣市還能看到鄉鎮市區。資料來自中央選舉委員會選舉資料庫。",
    source: CEC,
  },
  {
    q: "資料是官方的嗎？可以直接用嗎？",
    a: "資料來自中選會選舉資料庫，屬政府開放資料（授權第 1 版），已整理、加總、重新計算占比與投票率。結果與通過與否以中選會公告為準。",
    source: CEC,
  },
  {
    q: "人口結構的資料哪來的？",
    a: "內政部戶政司的「村里戶數、單一年齡人口」，已加總到鄉鎮市區並換算占比、中位年齡。",
  },
];
