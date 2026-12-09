import { MetadataRoute } from "next";
import { SITE_URL } from "@/shared/site/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: ["/go/", "/radar/live"] },
      // YandexBot（俄羅斯搜尋引擎）2026-12-06 統計：11/25 起 5,684 次請求、是 Googlebot 的 2.3 倍，
      // 讀者在台灣與日本、它帶來的真人 0：整站不給爬，省伺服器資源（Bing、Google、AI 搜尋照舊）
      { userAgent: "YandexBot", disallow: "/" },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
