import "server-only";
// 工具頁的「常見問答」資料（待辦：流量：工具頁加常見問答，2026-12-02）。
// 給 ChatGPT 搜尋、Perplexity、Google AI 摘要直接引用：問題用大家真的會問的說法，答案 2～3 句、先給答案或數字。
// 規則：只寫工具本身做得到、頁面 ToolNote 已經寫過的事實；稅率、法規這類會變的，答案開頭標「截至 2026-12」並附官方出處（source）。
// 不放中文本名、雷達位置（CLAUDE.md Key Constraints 1）。
//
// 欄位：q／a 是中文；qEn／aEn 是英文版（英文工具頁的工人之後填，兩個都有才會顯示，空的不顯示）；qJa／aJa 日文版。
// 元件 features/tool-catalog/components/ToolFaq.tsx；FAQPage JSON-LD 在 shared/site/json-ld.ts；Markdown 版在 features/seo/lib/markdown.ts（tools/<slug>）。
//
// 2026-12-07 工具頁登記檔整併：這支以前是 99 KB 的一整份，好幾個工人同時加工具時一直衝突。現在
// - 問答內容：每個工具一檔 features/<工具>/lib/faq.ts（2026-12-09 以前在 lib/content/faq/<slug>.ts），共用出處在 shared/registry/faq-sources.ts
// - 掛到哪個工具：features/tool-catalog/lib/tool-details.ts 該工具的 faq 欄位（新增工具在那裡加一行，不用改這支）
// - 這支只負責組成 TOOL_FAQ（key＝/tools/ 後面的 slug），外加不在 TOOL_PAGES 的頁（9 城頁、三個主題頁）

import { TOOL_DETAILS } from "@/features/tool-catalog/lib/tool-details";
import { TOOL_PAGES } from "@/shared/registry/tool-registry";
import { cityFaq } from "@/features/japan-weather/lib/city-guide";
import { JP_WEATHER_CITIES } from "@/shared/registry/weather-cities";
import { TW_CITIES, twCityFaq } from "@/features/taiwan-weather/lib/taiwan-weather";
import { khhFaq } from "@/features/airports/lib/khh-faq";
import { FUKUOKA_WEATHER_FAQ } from "@/features/japan-weather/lib/faq-fukuoka";
import { OSAKA_WEATHER_FAQ } from "@/features/japan-weather/lib/faq-osaka";
import { TOKYO_WEATHER_FAQ } from "@/features/japan-weather/lib/faq-tokyo";
import { AIR_TOOLS_FAQ } from "@/features/tool-catalog/lib/faq-air-tools";
import { JAPAN_GUIDE_FAQ } from "@/features/tool-catalog/lib/faq-japan-guide";
import { OPEN_DATA_FAQ } from "@/features/tool-catalog/lib/faq-open-data";
import type { FaqEntry, FaqItem } from "@/shared/registry/faq-sources";

export type { FaqEntry, FaqItem, FaqSource } from "@/shared/registry/faq-sources";

// 不在 TOOL_PAGES 的頁：日本天氣的城市頁（2026-12-02 合成 /tools/japan-weather 一個入口，城市頁網址與問答照舊）、三個主題頁（2026-12-03 小工具整併第二輪）
const PAGE_FAQ: Record<string, FaqItem[]> = {
  "fukuoka-weather": FUKUOKA_WEATHER_FAQ,
  "osaka-weather": OSAKA_WEATHER_FAQ,
  "tokyo-weather": TOKYO_WEATHER_FAQ,
  // 札幌、沖繩、京都、名古屋、廣島、仙台的問答由每月資料算出（features/japan-weather/lib/city-guide.ts）
  ...Object.fromEntries(JP_WEATHER_CITIES.filter((c) => c.data === "jma").map((c) => [c.slug, cityFaq(c.id)])),
  // 台北、台中、高雄（2026-12-08）：問答由氣象署每月資料算出（features/taiwan-weather/lib/taiwan-weather.ts）
  ...Object.fromEntries(TW_CITIES.map((c) => [c.slug, twCityFaq(c.id)])),
  "air-tools": AIR_TOOLS_FAQ,
  "japan-guide": JAPAN_GUIDE_FAQ,
  "open-data": OPEN_DATA_FAQ,
};

/** slug（/tools/ 後面那段）→ 問答。工具的部分從 tool-details.ts 的 faq 來 */
export const TOOL_FAQ: Record<string, FaqItem[]> = {
  ...Object.fromEntries(
    TOOL_PAGES.flatMap((t) => {
      const faq = TOOL_DETAILS[t.href].faq;
      return t.href.startsWith("/tools/") && faq ? [[t.href.slice("/tools/".length), faq]] : [];
    }),
  ),
  ...PAGE_FAQ,
};

// 不在 /tools/ 底下的工具頁（2026-12-07）：問答在自己的檔，這裡只登記給 llms.txt 這類「全部工具一起列」的地方用
const OTHER_FAQ: Record<string, () => FaqEntry[]> = {
  "/airports/khh": () => khhFaq("zh-Hant"),
};

/** 任何工具頁（含 /airports/khh 這種不在 /tools/ 底下的）的中文問答；沒有回空陣列 */
export function faqFor(href: string): FaqEntry[] {
  return href.startsWith("/tools/") ? toolFaq(href) : (OTHER_FAQ[href]?.() ?? []);
}

/** 這個工具網址（/tools/xxx）的問答；沒有資料回空陣列。locale 是 en 時只回兩個英文欄位都有的 */
export function toolFaq(href: string, locale: "zh-Hant" | "en" | "ja" = "zh-Hant"): FaqEntry[] {
  const slug = href.replace(/^(\/(?:en|ja))?\/tools\//, "");
  const all = TOOL_FAQ[slug] ?? [];
  // 只給日文頁的問答（jaOnly）不出現在中文、英文頁與 llms.txt、Markdown 版
  const items = locale === "ja" ? all : all.filter((i) => !i.jaOnly);
  if (locale === "ja") return items.flatMap((i) => (i.qJa && i.aJa ? [{ q: i.qJa, a: i.aJa, source: i.source && { label: i.source.labelJa ?? i.source.label, url: i.source.url } }] : []));
  if (locale === "en") return items.flatMap((i) => (i.qEn && i.aEn ? [{ q: i.qEn, a: i.aEn, source: i.source && { label: i.source.labelEn ?? i.source.label, url: i.source.urlEn ?? i.source.url } }] : []));
  return items.map(({ q, a, source }) => ({ q, a, source }));
}
