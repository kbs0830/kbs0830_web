import { pageCardImage } from "@/shared/site/og-card";

// 小工具總覽的分享圖（2026-12-03，外部流量）：原本跟首頁共用「PINGWEI LI — Portfolio」那張，貼到 LINE／Facebook 看不出這頁是工具；版面在 shared/site/og-card.tsx
export const alt = "PINGWEI LI · 小工具 Tools";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  return pageCardImage({
    eyebrow: "小工具 · Tools",
    eyebrowEn: "Tools",
    title: "免費線上小工具",
    titleEn: "Free Online Tools",
    description: "日幣換匯、日本退稅、台灣飛日本班機、機場、METAR、坪畳換算。不用登入、不存你輸入的東西。",
    descriptionEn: "Yen rates, Japan tax refund, Taiwan–Japan flights, airports, METAR. No login, nothing stored.",
  });
}
