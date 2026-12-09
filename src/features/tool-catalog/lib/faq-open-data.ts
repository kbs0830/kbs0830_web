import type { FaqItem } from "@/shared/registry/faq-sources";

export const OPEN_DATA_FAQ: FaqItem[] = [
  {
    q: "台灣開放資料這一頁有哪些地圖與統計？",
    a: "四個：台灣選舉地圖（縣市長、總統、立委等的政黨版圖與投票率）、自來水硬度地圖、高雄交通事故熱點地圖、訪日台灣旅客與台灣機場旅客的逐月與逐年統計。",
    qEn: "Which maps and statistics are on the Taiwan Open Data page?",
    aEn: "Four: an election map (party maps and turnout), a tap-water hardness map, a Kaohsiung traffic-accident hot-spot map, and monthly and yearly statistics on Taiwanese visitors to Japan and passengers at Taiwan's airports. The election map is available in Chinese only.",
  },
  {
    q: "這些地圖的資料從哪裡來？",
    a: "都是政府機關公開的資料：選舉資料來自中央選舉委員會、自來水硬度來自台灣自來水公司、交通事故來自警政署、旅客統計來自民用航空局與日本政府觀光局。每一頁都標出資料來源與更新日。",
    qEn: "Where does the data come from?",
    aEn: "All of it is published by government agencies: election results from the Central Election Commission, water hardness from Taiwan Water Corporation, traffic accidents from the National Police Agency, and visitor statistics from the Civil Aeronautics Administration and the Japan National Tourism Organization. Each page names its source and update date.",
  },
  {
    q: "資料沒有的地方會不會用猜的補上？",
    a: "不會。沒有資料的鄉鎮、年份就標「沒有資料」，不內插、不估計；座標明顯填錯的事故會排除並在頁面說明。",
    qEn: "Does the site fill gaps in the data with guesses?",
    aEn: "No. Townships or years without data are marked as having none, with no interpolation or estimates, and accidents with obviously wrong coordinates are excluded and explained on the page.",
  },
];
