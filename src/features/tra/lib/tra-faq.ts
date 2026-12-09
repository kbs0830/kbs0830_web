import type { FaqItem } from "@/shared/registry/faq-sources";
import { TRA_CODES_FAQ, TRA_CROSSING_FAQ, TRA_NUMBERS_FAQ, TRA_TRAINS_FAQ } from "@/features/tra/lib/faq";

// 台鐵小工具各分頁挑幾題（共 8，上限；交會 3 題含即時誤點；題目本身在 features/tra/lib/faq.ts，2026-12-02）
export const TRA_FAQ: FaqItem[] = [...TRA_CROSSING_FAQ, ...TRA_NUMBERS_FAQ.filter((_, i) => [0, 1].includes(i)), ...TRA_CODES_FAQ.filter((_, i) => [0, 4].includes(i)), ...TRA_TRAINS_FAQ.slice(0, 1)];
