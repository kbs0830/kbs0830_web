import type { FaqItem } from "@/shared/registry/faq-sources";

export const AI_CRAWLERS_FAQ: FaqItem[] = [
  {
    q: "怎麼知道我的網站有沒有擋 GPTBot、ClaudeBot？",
    a: "輸入網域，工具會讀它的 robots.txt，列出 GPTBot、ClaudeBot、Google-Extended 等 AI 爬蟲跟搜尋引擎能不能抓，並順便看有沒有 llms.txt。",
  },
  {
    q: "robots.txt 擋了，AI 爬蟲就一定進不來嗎？",
    a: "不一定。robots.txt 是君子協定，只有守規矩的爬蟲會照做；Cloudflare 之類的防火牆另外擋的話，這個工具看不出來。",
  },
  {
    q: "怎麼知道 log 裡的 User-Agent 是誰？",
    a: "貼上那串 User-Agent，工具判斷是瀏覽器、搜尋引擎、AI 爬蟲還是其他機器人。",
  },
  {
    q: "查詢的網域會被記錄嗎？",
    a: "不會。由網站伺服器去讀你輸入網域的 robots.txt（不收 IP、不連內網），同一個網域 10 分鐘內只抓一次，不記錄誰查了什麼。",
  },
];
