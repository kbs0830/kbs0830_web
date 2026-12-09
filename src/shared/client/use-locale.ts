import { usePathname } from "next/navigation";
import { localeOf, type Locale } from "@/shared/i18n/config";

/**
 * client 元件判斷目前語言（2026-12-01 雙語版）：/en 開頭是英文。頁框的小元件（選單、Ctrl+K、浮動按鈕、頁尾即時資訊）
 * 散在各個 layout／頁面裡，一層層傳 prop 太繞，直接看網址。Server Component 用 locale prop（區塊元件、PageShell）。
 */
export function useLocale(): Locale {
  return localeOf(usePathname() || "/");
}
