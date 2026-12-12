import { EN_ONLY_TOOL_PAGES, TOOL_PAGES, isTopLevelTool, type SitePage, type ToolGroupId } from "@/shared/registry/tool-registry";
import { hasEnglish } from "@/shared/i18n/config";

// 「這個語言的工具清單有哪些工具、共幾個」的唯一出處（2026-12-13）。
// 用的地方：右上角選單（SiteIndex，client）、/tools 與 /en/tools 的「N 個工具」與搜尋框、首頁「全部 N 個」、Hero 證據列（toolCardCount）。
// 以前選單自己數（英文選單連只有中文頁的工具也列，48 個）、/en/tools 只數有英文頁的（35 個），兩個數字對不上（麻糬的分類報告、12/13 查證）。
// 現在英文選單跟 /en/tools 一樣只列有英文頁的工具（＋只有英文頁的 EN_ONLY_TOOL_PAGES），兩邊都讀這一份。
// 季節工具淡季收成小連結（tool-details.ts 的 season）照樣算一個工具：它還在清單上，只是變成主卡底下的一行字；
// 所以這個數字不隨日期變，選單（靜態、不知道今天幾月）跟 /tools 永遠一樣。
// 這支會進 client（選單）：只 import 小檔（tool-registry、i18n/config），不要 import tool-details／tool-en。
// 日文版另有自己的名單（tool-ja.ts 的 TOOL_JA），數量就是 TOOL_JA.length。

export type ListedTool = SitePage & { group: ToolGroupId };

/** 這個語言的工具清單（中文：全部工具；英文：有英文頁的＋只有英文頁的），順序照 TOOL_PAGES */
export function listedTools(locale: "zh-Hant" | "en" = "zh-Hant"): ListedTool[] {
  if (locale !== "en") return TOOL_PAGES.filter((t) => isTopLevelTool(t.href));
  return [...TOOL_PAGES.filter((t) => hasEnglish(t.href) && isTopLevelTool(t.href, hasEnglish)), ...EN_ONLY_TOOL_PAGES];
}

/** 這個語言有幾個工具（/tools 標題、搜尋框、選單、首頁都用這個） */
export const toolCount = (locale: "zh-Hant" | "en" = "zh-Hant"): number => listedTools(locale).length;
