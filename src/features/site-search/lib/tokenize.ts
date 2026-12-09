// 站內搜尋的切字與查詢解析（純函式：伺服器建索引、查詢、單元測試共用，不讀檔、不碰 node:sqlite）。
//
// 為什麼自己切字（2026-12-10 實測，不是憑印象）：
//   - SQLite FTS5 內建的 unicode61 把一整串漢字當成「一個詞」，搜「航班」找不到「直飛航班」。
//   - trigram（三字一組）搜不到 2 字詞，而中文最常見的就是 2 字詞（航班、早鳥、福岡、天氣）。
//   - Intl.Segmenter("zh") 的斷詞會斷錯：「航班」→ 航｜班、「早鳥票」→ 早｜鳥｜票、「直飛航班」→ 直｜飛航｜班，
//     查詢跟索引斷法一旦不同就搜不到；字典斷詞對新詞（人名、站名、技術詞）也沒把握。
//   - 所以：連續的漢字／假名切成「重疊的兩字一組（bigram）」：「直飛航班」→ 直飛 飛航 航班；英文、數字照詞切（跟 unicode61 一樣）。
//     查詢同一個函式切，把一段漢字當成「詞組」比對（bigram 必須連續出現＝原文有這串字），不會有「飛」「航」湊起來的假命中。
//   - 切好的字用空白接起來再存進 tokenize='unicode61' 的 FTS5 表（unicode61 只負責在空白切開、轉小寫）。
//   - 代價：1 個漢字沒有 bigram，查詢單字時改走 LIKE（見 fts-index.ts 的 searchLoneChars）。

/** 漢字、假名、韓文：這些字連在一起時切 bigram。ー（長音）、々（疊字）、〆 的 script 是 Common，要自己列 */
const CJK_CHAR = String.raw`\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}ー々〆`;
const RUN_RE = new RegExp(String.raw`([${CJK_CHAR}]+)|((?:(?![${CJK_CHAR}])[\p{L}\p{N}\p{M}])+)`, "gu");

/**
 * 查詢的上限（資安審查，2026-12-10）：一段漢字最多取前 16 個字、整句最多 16 段。
 * 沒有上限時，80 字的查詢會產生近 80 個 bigram 的 OR 查詢，補查的 snippet 反白（fts-index.ts 的 longestPiece）
 * 還是「長度平方」次的子字串搜尋；真人不會連續打超過 16 個字不空格，截掉不影響結果。
 */
export const MAX_QUERY_RUN = 16;
export const MAX_QUERY_RUNS = 16;

export type Run = { kind: "cjk" | "word"; text: string };

/** 全形轉半形（NFKC）、小寫，再切成「漢字連續段」與「英數詞」；標點、空白、符號都是分隔 */
export function runsOf(input: string): Run[] {
  const out: Run[] = [];
  for (const m of input.normalize("NFKC").toLowerCase().matchAll(RUN_RE)) {
    out.push(m[1] ? { kind: "cjk", text: m[1] } : { kind: "word", text: m[2] });
  }
  return out;
}

/** 一段漢字 → 重疊的兩字一組；只有 1 個字回空陣列。用 Array.from 照 code point 切（罕用漢字在 BMP 外） */
export function bigrams(cjk: string): string[] {
  const chars = Array.from(cjk);
  const out: string[] = [];
  for (let i = 0; i + 1 < chars.length; i++) out.push(chars[i] + chars[i + 1]);
  return out;
}

/** 索引用：整段文字 → 用空白接起來的 token 字串（漢字＝bigram、英數＝詞）。單獨一個漢字不進索引（查詢走 LIKE） */
export function indexText(text: string): string {
  const tokens: string[] = [];
  for (const r of runsOf(text)) {
    if (r.kind === "cjk") tokens.push(...bigrams(r.text));
    else tokens.push(r.text);
  }
  return tokens.join(" ");
}

/**
 * 查詢別名（很少，只放「寫法跟內文差很多又常被搜」的縮寫）：TS7 是 TypeScript 7 的口語縮寫，內文一次都沒寫過「TS7」
 * （2026-12-10 grep content、src 都是 0 筆），不展開就永遠搜不到那幾篇文章。比對的 key 是切好之後的單一詞。
 */
export const QUERY_ALIASES: Readonly<Record<string, string>> = { ts7: "typescript 7" };

export interface ParsedQuery {
  /** FTS5 MATCH 用的字串；沒有可比對的詞（空字串、只有符號、只有單一漢字）回 null */
  match: string | null;
  /**
   * 退一步（中文使用者常不打空格：「高雄福岡航班」要找到「高雄小港機場到福岡的航班」）：
   * match＝FTS 候選查詢（每段 3 字以上的漢字改成「任一個 bigram 命中」的 OR，其餘照舊 AND）；
   * runs＝那些漢字段各自的 bigram 清單，候選文件要「涵蓋夠多」才算命中（looseCovered）。
   * 為什麼不是「每個 bigram 各自 AND」：整段連著打時，詞與詞交界的 bigram（雄福、岡航）在原文不存在，全部 AND 一定 0 筆。
   * 沒有任何一段漢字有 2 個以上 bigram 時是 null（那就跟詞組查詢一樣，不用退一步）。
   */
  loose: { match: string; runs: string[][] } | null;
  /** 只有單一漢字（或多個單字）的查詢：match 為 null，改拿這些字走 LIKE */
  lone: string[];
  /** 找 snippet、標示命中處用的原文詞（漢字用整段，不是 bigram）；已小寫 */
  needles: string[];
}

/** 把使用者打的字變成 FTS5 查詢。詞跟詞之間是 AND；每一段漢字是「詞組」；最後一個英數詞加前綴（打到一半也搜得到） */
export function parseQuery(raw: string): ParsedQuery {
  const runs: Run[] = [];
  for (const r of runsOf(raw).slice(0, MAX_QUERY_RUNS)) {
    const alias = r.kind === "word" ? QUERY_ALIASES[r.text] : undefined;
    if (alias) runs.push(...runsOf(alias));
    else runs.push(r);
  }
  const parts: string[] = [];
  const looseParts: string[] = [];
  const looseRuns: string[][] = [];
  const needles: string[] = [];
  const lone: string[] = [];
  runs.forEach((r, i) => {
    if (r.kind === "cjk") {
      const text = Array.from(r.text).slice(0, MAX_QUERY_RUN).join("");
      const grams = bigrams(text);
      if (grams.length === 0) {
        lone.push(r.text);
        return;
      }
      parts.push(`"${grams.join(" ")}"`);
      if (grams.length > 1) {
        looseParts.push(`(${grams.map((g) => `"${g}"`).join(" OR ")})`);
        looseRuns.push(grams);
      } else looseParts.push(parts[parts.length - 1]);
      needles.push(text);
      return;
    }
    // 只有最後一段（而且是英數詞、至少 2 字）加 *：打字中的 "typesc" → typescript。中間的詞要完整比對
    const prefix = i === runs.length - 1 && r.text.length >= 2 ? "*" : "";
    parts.push(`"${r.text}"${prefix}`);
    looseParts.push(`"${r.text}"${prefix}`);
    needles.push(r.text);
  });
  // 有 bigram／英數詞可比對時，順手打進去的單一漢字（例：「福 天氣」「TS7 的」）沒有資訊量，丟掉；整句只剩單字時才走 LIKE
  if (parts.length > 0) return { match: parts.join(" AND "), loose: looseRuns.length ? { match: looseParts.join(" AND "), runs: looseRuns } : null, lone: [], needles };
  return { match: null, loose: null, lone, needles: lone };
}

/** 一段漢字的 bigram 在文中至少要出現幾個才算「涵蓋」：至少 2 個、至少一半（詞與詞交界的 bigram 不存在，一般是 bigram 總數的一小半以下） */
export const looseNeeded = (grams: number) => Math.max(2, Math.ceil(grams / 2));

export interface FieldTexts {
  title: string;
  tags: string;
  summary: string;
  body: string;
}

/**
 * 鬆散命中的排序分數：跟 bm25 同一套欄位權重（標題 10、標籤 6、摘要 4、內文 1），
 * 每個欄位各算「涵蓋了幾個 bigram」再乘權重——標題、摘要有的字比長文內文裡散落的字重要（以前整篇接起來算涵蓋數，短標題完全贏不了長文）。
 * 門檻（至少 2 個且過半）照舊用整篇判斷：整篇都不夠就回 0（不收）。fields 已 NFKC＋小寫。
 */
export function looseScore(fields: FieldTexts, runs: string[][], weights: Record<keyof FieldTexts, number>): number {
  if (looseCovered(`${fields.title} ${fields.tags} ${fields.summary} ${fields.body}`, runs) === 0) return 0;
  let score = 0;
  for (const key of ["title", "tags", "summary", "body"] as const) {
    for (const grams of runs) for (const g of grams) if (fields[key].includes(g)) score += weights[key];
  }
  return score;
}

/** text（已 NFKC＋小寫）對 runs 裡每一段漢字都涵蓋夠多 bigram；回傳涵蓋的 bigram 總數，不夠回 0 */
export function looseCovered(text: string, runs: string[][]): number {
  let total = 0;
  for (const grams of runs) {
    let n = 0;
    for (const g of grams) if (text.includes(g)) n++;
    if (n < looseNeeded(grams.length)) return 0;
    total += n;
  }
  return total;
}
