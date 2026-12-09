import type { Route } from "next";
import { englishPath, japanesePath, type Locale } from "@/shared/i18n/config";

// 台灣交通四個工具（2026-12-03 共用版型，kbs-site parts/18.md §10）：順序固定 高鐵／台鐵／捷運／客運，四頁的切換列共用這一份。
export type TransportMode = "thsr" | "tra" | "mrt" | "bus";

export const TRANSPORT_MODES: readonly { key: TransportMode; href: string; zh: string; en: string; ja: string }[] = [
  { key: "thsr", href: "/tools/thsr", zh: "高鐵", en: "HSR", ja: "高鉄" },
  { key: "tra", href: "/tools/tra", zh: "台鐵", en: "Railway", ja: "台鉄" },
  { key: "mrt", href: "/tools/mrt", zh: "捷運", en: "Metro", ja: "MRT" },
  { key: "bus", href: "/tools/intercity-bus", zh: "客運", en: "Bus", ja: "高速バス" },
];

/** 這個交通工具在該語言的網址：沒有那個語言的版本就退回中文頁 */
export function modeHref(href: string, locale: Locale): Route {
  // 先轉成 string 再比：Route 是幾千個網址的聯集，直接 ?? 會讓 TS 報「union type too complex」
  const en = englishPath(href) as string | null;
  const ja = japanesePath(href) as string | null;
  const out: string = locale === "en" && en ? en : locale === "ja" && ja ? ja : href;
  return out as Route;
}

export const modeLabel = (m: (typeof TRANSPORT_MODES)[number], locale: Locale) => (locale === "en" ? m.en : locale === "ja" ? m.ja : m.zh);
