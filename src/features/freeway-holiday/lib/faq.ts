import type { FaqItem } from "@/shared/registry/faq-sources";

// /tools/freeway-holiday 的常見問答（2026-12-14）。數字只寫頁面確實有做的事。
const SRC: FaqItem["source"] = { label: "交通部高速公路局「交通資料庫」", labelEn: "Freeway Bureau traffic database (TISV)", url: "https://tisvcloud.freeway.gov.tw/" };

export const FREEWAY_HOLIDAY_FAQ: FaqItem[] = [
  {
    q: "春節國道幾點最塞？",
    a: "每條路、每一天都不一樣。這頁把 2022～2026 年春節每天的國道車速做成熱度格：選國 1、國 3 或國 5 的方向，再選除夕、初一、初二…，第一句就會寫那一天最塞的 30 分鐘、塞了幾公里、哪一段最慢，下面還能逐年比較同一天。這些都是過去的實測，不是預報。",
    source: SRC,
  },
  {
    q: "資料從哪裡來？準不準？",
    a: "來自高速公路局交通資料庫的 M05A：ETC 門架之間每 5 分鐘的小客車區間平均車速。本站把它合成 30 分鐘一格，換算到交流道之間的路段；30 分鐘內小客車不到 20 輛的格子當作沒有資料，避免半夜一兩台車造成誤判。這是過去的實際車速，不能保證今年會一樣，出發前請再看即時路況。",
    source: SRC,
  },
  {
    q: "為什麼沒有國 2、國 6、國 10 或 2021 年？",
    a: "高公局的歷史門架車速只有國 1、國 3、國 5（含汐五高架），國 2、國 4、國 6、國 8、國 10 沒有同樣的歷史檔；歷史檔從 2021 年 6 月才開始，所以 2021 年春節抓不到。2024 年的 228 只放平日一天，不算連假，也沒有收。",
    source: SRC,
  },
];
