// 404 頁依網址挑相關工具（2026-12-12）：訪客打錯／猜錯網址（/tools/baggage-rules），
// 把網址拆成字，比對工具的網址字、中英文名、關鍵字，挑出最像的；沒有好的配對回空陣列，由呼叫端退回固定推薦。
// 純函式，沒有 React、不讀登記表（候選由 server 端組好傳進來），所以能直接單元測試。

export interface ToolCandidate {
  href: string; // 中文網址（比對用）
  to: string; // 這個語言的連結
  name: string;
  line: string;
  /** 比對用的小寫字串：網址最後一段、中英文名、關鍵字 */
  keys: string;
}

// 同義字：猜網址的人常用的字 → 站上實際用的字（key 與 value 都小寫）
const SYNONYMS: Record<string, string[]> = {
  baggage: ["luggage"],
  bag: ["luggage"],
  bags: ["luggage"],
  suitcase: ["luggage"],
  carryon: ["luggage"],
  customs: ["luggage", "customs"],
  liquid: ["luggage"],
  powerbank: ["power", "bank"],
  rail: ["train"],
  railway: ["tra"],
  shinkansen: ["train"],
  exchange: ["jpy"],
  yen: ["jpy"],
  currency: ["jpy"],
  forex: ["jpy"],
  rain: ["weather"],
  forecast: ["weather"],
  temperature: ["weather"],
  airport: ["airport"],
  visa: ["entry"],
  immigration: ["entry"],
  行李: ["luggage"],
  托運: ["luggage"],
  託運: ["luggage"],
  // 2026-12-13（S-20）：更多常見拼法
  baggageallowance: ["luggage"],
  allowance: ["luggage"],
  liquids: ["luggage"],
  battery: ["power", "bank"],
  lithium: ["power", "bank"],
  charger: ["power", "bank"],
  refund: ["tax"],
  taxfree: ["tax"],
  money: ["jpy"],
  trash: ["garbage"],
  rubbish: ["garbage"],
  waste: ["garbage"],
  holiday: ["holidays"],
  cherry: ["sakura"],
  blossom: ["sakura"],
  autumn: ["koyo"],
  foliage: ["koyo"],
  snow: ["ski"],
  adapter: ["plug"],
  socket: ["plug"],
  quake: ["earthquake"],
  jrpass: ["jr", "pass"],
  apartment: ["rent"],
};

// 太常見、不帶意義的字（網址分段、虛詞）
const STOP = new Set(["tools", "tool", "en", "ja", "the", "and", "to", "of", "for", "page", "html", "php", "index", "www", "app", "api", "guide", "info", "check", "list"]);

// 地名、泛稱：單獨出現時什麼都沒指到（/japan、/fukuoka、/日本指南），比對時略過，退回固定推薦。
// 「japan-weather」「fukuoka-garbage」還是靠後面那個字（weather、garbage）對上。
const GENERIC = new Set(["japan", "japanese", "fukuoka", "taiwan", "tokyo", "osaka", "travel", "trip", "tips", "日本", "台灣", "台湾", "福岡", "工具", "小工具", "指南", "攻略", "懶人包", "資訊", "查詢", "規定", "介紹", "教學"]);
const isCjk = (w: string) => /[\u3400-\u9fff]/.test(w);

export function pathWords(path: string): string[] {
  let decoded = path;
  try {
    decoded = decodeURIComponent(path);
  } catch {
    // 壞掉的百分比編碼：照原字串
  }
  const words = decoded
    .toLowerCase()
    .split(/[^a-z0-9\u3040-\u30ff\u3400-\u9fff]+/)
    .filter((w) => w.length >= 2 && !STOP.has(w) && !GENERIC.has(w));
  return [...new Set(words)];
}

function expand(words: string[]): { w: string; weight: number }[] {
  const out: { w: string; weight: number }[] = words.map((w) => ({ w, weight: 1 }));
  for (const w of words) for (const s of SYNONYMS[w] ?? []) out.push({ w: s, weight: 1 });
  // 中文網址沒有空格：「行李規定」另外拆成兩個字一組（行李、李規、規定），泛稱的組（規定）不算
  for (const w of words) {
    if (!isCjk(w) || w.length <= 2) continue;
    for (let i = 0; i + 2 <= w.length; i++) {
      const g = w.slice(i, i + 2);
      if (!GENERIC.has(g)) out.push({ w: g, weight: 1 });
    }
  }
  return out;
}

/** 一個候選對這串字的分數：整字吻合 2、包含 1（至少 3 個字母才算包含，避免 "to"、"jp" 這種亂中） */
export function scoreTool(words: string[], c: ToolCandidate): number {
  const slug = c.href.split("/").at(-1) ?? "";
  const slugWords = slug.split("-");
  const keyWords = new Set(c.keys.split(/[^a-z0-9\u3040-\u30ff\u3400-\u9fff]+/).filter(Boolean));
  let score = 0;
  const seen = new Set<string>();
  for (const { w } of expand(words)) {
    if (seen.has(w)) continue;
    seen.add(w);
    if (isCjk(w)) {
      // 中文：名稱或關鍵字裡有這個詞就算（keys 的中文是整段，不能用整字比對）
      if (c.keys.includes(w)) score += 3;
      continue;
    }
    if (slugWords.includes(w)) score += 3;
    else if (keyWords.has(w)) score += 2;
    else if (w.length >= 4 && c.keys.includes(w)) score += 1;
  }
  return score;
}

/** 挑最多 limit（預設 3）個相關工具；最高分不到 3（沒有一個字真的對上網址或名稱）就回空陣列 */
export function pickRelated(path: string, candidates: ToolCandidate[], limit = 3): ToolCandidate[] {
  const words = pathWords(path);
  if (words.length === 0) return [];
  const scored = candidates
    .map((c, i) => ({ c, i, s: scoreTool(words, c) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.i - b.i);
  const top = scored[0]?.s ?? 0;
  if (top < 3) return [];
  // 跟最高分差太多的不要（只湊數的弱配對）
  return scored.filter((x) => x.s >= Math.max(3, top / 2)).slice(0, limit).map((x) => x.c);
}
