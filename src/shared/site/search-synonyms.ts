// 站內搜尋同義詞表（2026-12-13，麻糬 S-13／S-17）：Ctrl+K（shared/layout/QuickJump）跟 /tools 頁內搜尋（features/tool-catalog/lib/tool-search.ts）共用這一份。
// 純函式、不碰 DOM／Node，放 shared 是因為兩邊都要用（shared 不能 import 功能）。
//
// 怎麼加同義詞：在 SYNONYM_GROUPS 加一組字串陣列（同一組的詞互相等價；小寫、不用管全形半形）。
//   - 使用者打其中一個詞，搜尋就會「另外」用同組其他詞再找一次；原本的字命中的結果一律排在前面，同義詞才找得到的接在後面。
//   - 同義詞只換「字」，不新增頁面；要讓某個詞直接導到某一頁，改 GUIDE_WORDS／GUIDE_REST（下面）或直接在該頁的 desc 加關鍵字。
//   - 英文頁看得到的建議會自動濾掉含漢字／假名的詞（英文頁不能出現漢字，e2e/i18n.spec.ts）。
//   - 太泛的詞（例如「班次」會撞台鐵）不要放進來；同義詞只是補位，不是把整站都撈出來。

/** 「指南」這一類的詞：單獨打，或只加上「日本／福岡」，就導到小工具總覽的日本旅行分組（站上沒有獨立的指南頁，使用者決定不做 /japan） */
export const GUIDE_WORDS: readonly string[] = ["指南", "懶人包", "攻略", "guide", "ガイド"];

export const SYNONYM_GROUPS: readonly (readonly string[])[] = [
  // 「日本指南」→ 日本懶人包／日本攻略…（全文搜尋 /api/search/text 也用這份：原字沒找到才補，見 fts-index.ts）
  GUIDE_WORDS,
  ["福岡", "福冈", "fukuoka", "ふくおか"],
  ["記事", "文章", "部落格", "blog"],
  ["製作物", "專案", "作品", "projects"],
  ["垃圾", "ごみ", "ゴミ", "粗大ごみ", "garbage", "trash"],
  ["換匯", "日幣", "匯率", "日圓", "jpy"],
  ["班號", "航班號碼", "flight number"],
  ["櫻花", "賞櫻", "花見", "さくら", "sakura"],
  ["紅葉", "楓葉", "もみじ", "autumn leaves"],
];

/** 拿掉指南詞之後剩下這些字，也算在找日本旅行指南 */
const GUIDE_REST = new Set(["", "日本", "福岡", "去日本", "日本旅遊", "日本旅行", "旅遊", "旅行", "入境", "japan", "fukuoka", "travel", "trip"].map((s) => s.toLowerCase()));

const norm = (s: string) => s.normalize("NFKC").toLowerCase().trim();
const HAS_CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;

/** 把 q 裡的 from 換成 to；中日文換成英文（或反過來）時前後補空格（「福岡天氣」→「fukuoka 天氣」，不會黏成一個詞 fukuoka天氣） */
function swap(q: string, from: string, to: string): string {
  const mixed = HAS_CJK.test(from) !== HAS_CJK.test(to);
  return q.replace(from, mixed ? ` ${to} ` : to).replace(/\s+/g, " ").trim();
}

export const JP_TRIP_ANCHOR = "/tools#g-jp-trip";

/** 這個查詢是不是在找日本／福岡旅行指南（→ 導到 /tools#g-jp-trip） */
export function isGuideIntent(query: string): boolean {
  const q = norm(query);
  if (!q) return false;
  for (const w of GUIDE_WORDS) {
    if (!q.includes(w)) continue;
    if (GUIDE_REST.has(q.replace(w, "").trim())) return true;
  }
  return false;
}

/**
 * 查詢 → 要多比對的其他說法（不含原本那個字）。每次只換一個詞（不連鎖）：同組的其他詞各一個變體；
 * 指南詞拿掉之後剩下的字也是變體（「櫻花攻略」→「櫻花」）。最多 12 個。
 */
export function synonymVariants(query: string): string[] {
  const q = norm(query);
  if (!q) return [];
  const out = new Set<string>();
  for (const group of SYNONYM_GROUPS) {
    // 最長的詞先比（「粗大ごみ」比「ごみ」先）
    const members = [...group].map(norm).sort((a, b) => b.length - a.length);
    const hit = members.find((m) => q.includes(m));
    if (!hit) continue;
    for (const m of members) if (m !== hit) out.add(swap(q, hit, m));
  }
  for (const w of GUIDE_WORDS) {
    if (!q.includes(w)) continue;
    const rest = q.replace(w, "").trim();
    if (rest) out.add(rest);
  }
  out.delete(q);
  return [...out].slice(0, 12);
}

/** 給「找不到」畫面的建議字：同義詞變體裡挑；英文頁不能出現漢字／假名，濾掉 */
export function suggestWords(query: string, opts: { latinOnly?: boolean } = {}): string[] {
  const v = synonymVariants(query);
  return opts.latinOnly ? v.filter((s) => !HAS_CJK.test(s)) : v;
}
