import type { FaqItem } from "@/shared/registry/faq-sources";
import { JNTO, CAA } from "@/shared/registry/faq-sources";

export const AIR_TRAVEL_STATS_FAQ: FaqItem[] = [
  {
    q: "台灣人去日本的人數有多少？",
    a: "工具用日本政府観光局（JNTO）的官方統計，列出 2003 年起每月的訪日台灣旅客人次，並累計當年度、對比去年同期。",
    source: JNTO,
  },
  {
    q: "台灣機場的國際線旅客有恢復到疫情前嗎？",
    a: "工具用民航局各機場營運量，列出 2016 年起台灣各機場國際（含兩岸）線旅客，並換成相對 2019 年的指數，可以直接看出各機場回到多少。",
    source: CAA,
  },
  {
    q: "資料多久更新？會預測未來嗎？",
    a: "每月整理一次。工具只呈現資料，不做預測。",
  },
];
