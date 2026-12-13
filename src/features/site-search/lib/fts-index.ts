import "server-only";
import { DatabaseSync } from "node:sqlite";
import { indexText, looseScore, parseQuery, type FieldTexts, type ParsedQuery } from "./tokenize";
import { synonymVariants } from "@/shared/site/search-synonyms";
import type { SearchKind, SearchLang, SearchResult, SearchSnippet } from "@/shared/site/search-types";

// 站內搜尋索引（2026-12-10）：node:sqlite 的記憶體資料庫（`:memory:`）＋FTS5，bm25 排序。
// 索引只是「副本」：內容以原始檔（content/*.mdx、tool-registry、projects）為準，伺服器啟動後第一次查詢時從原始檔現場建一份，
// 重新部署＝換新 process＝重建，不會有「索引跟內容對不上」的問題，也不用寫進 data/、不用管備份。
// 為什麼不 build 時產生：build 輸出要多管一份檔案（還得跟 .live/ 雙槽部署對上），而建一次只要幾十毫秒（量測數字見文章 site-search-fts5），
// 第一個訪客多等這一下可以接受；也不必在每次查詢時讀 200 篇 MDX。
// 切字與查詢語法見 tokenize.ts；欄位權重沿用舊部落格搜尋：標題 10、標籤 6、摘要 4、內文 1。

export interface SearchDoc {
  kind: SearchKind;
  lang: SearchLang;
  href: string;
  title: string;
  sub: string;
  /** 只拿來比對、不顯示、算在標題欄（權重 10）：文章的英文標題、SEO 標題這類另一種說法 */
  alt?: string;
  tags: string;
  summary: string;
  body: string;
  /** YYYY-MM-DD；分數相同時新的在前。沒有日期（頁面、工具）給空字串 */
  date: string;
}

type Row = SearchDoc & { id: number };

const WEIGHTS = { title: 10, tags: 6, summary: 4, body: 1 } as const;
const SNIPPET_CONTEXT = 40;
const MAX_PIECE = 8;
/** 鬆散查詢先撈幾筆候選再篩（OR 的候選可能很多，但全站才幾百份文件） */
const LOOSE_CANDIDATES = 300;

export class FtsIndex {
  private db = new DatabaseSync(":memory:");
  readonly size: number;

  constructor(docs: readonly SearchDoc[]) {
    const db = this.db;
    db.exec(`
      CREATE TABLE docs (
        id INTEGER PRIMARY KEY, kind TEXT NOT NULL, lang TEXT NOT NULL, href TEXT NOT NULL, title TEXT NOT NULL, sub TEXT NOT NULL,
        tags TEXT NOT NULL, summary TEXT NOT NULL, body TEXT NOT NULL, date TEXT NOT NULL,
        l_title TEXT NOT NULL, l_tags TEXT NOT NULL, l_summary TEXT NOT NULL, l_body TEXT NOT NULL
      );
      CREATE VIRTUAL TABLE fts USING fts5(title, tags, summary, body, tokenize = 'unicode61 remove_diacritics 0');
    `);
    const insDoc = db.prepare(
      "INSERT INTO docs (id, kind, lang, href, title, sub, tags, summary, body, date, l_title, l_tags, l_summary, l_body) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    );
    const insFts = db.prepare("INSERT INTO fts (rowid, title, tags, summary, body) VALUES (?, ?, ?, ?, ?)");
    // 單一漢字查詢用的小寫欄位（NFKC＋小寫，跟切字同一套正規化）
    const norm = (s: string) => s.normalize("NFKC").toLowerCase();
    db.exec("BEGIN");
    docs.forEach((d, i) => {
      const id = i + 1;
      const title = `${d.title} ${d.sub} ${d.alt ?? ""}`.trim();
      insDoc.run(id, d.kind, d.lang, d.href, d.title, d.sub, d.tags, d.summary, d.body, d.date, norm(title), norm(d.tags), norm(d.summary), norm(d.body));
      insFts.run(id, indexText(title), indexText(d.tags), indexText(d.summary), indexText(d.body));
    });
    db.exec("COMMIT");
    this.size = docs.length;
  }

  /**
   * 查詢：回傳最多 limit 筆（詞組命中在前、bm25 由好到壞，同分新的在前；詞組命中不夠時，後面補「漢字不連續」的鬆散命中）。lang 只回那個語言的內容；kinds 空陣列＝不限種類。
   * 空字串、只有符號回 []。
   */
  search(q: string, opts: { lang: SearchLang; kinds?: readonly SearchKind[]; limit?: number }): SearchResult[] {
    const limit = Math.max(1, Math.min(opts.limit ?? 10, 50));
    const kinds = opts.kinds ?? [];
    const parsed = parseQuery(q);
    const out = this.rowsFor(parsed, opts.lang, kinds, limit, new Set(), true);
    // 同義詞（2026-12-13，麻糬 S-13；表在 shared/site/search-synonyms.ts）：原字的結果（含鬆散命中）不到 limit 筆時，
    // 才換同義詞再找，接在原字結果「後面」、已出現的略過——同義詞命中永遠不會蓋過原字命中，原字找得夠多時一次都不查。
    // 「日本指南」→ 日本懶人包、日本攻略…；每個變體只收詞組命中、不做鬆散補查（鬆散命中靠「部分字出現」，拿同義詞去湊會有「ごみ＋亂字」這種假命中），最多 12 個變體、每個只補到 limit 為止。
    if (out.length < limit) {
      const seen = new Set(out.map((x) => x.id));
      for (const v of synonymVariants(q)) {
        if (out.length >= limit) break;
        out.push(...this.rowsFor(parseQuery(v), opts.lang, kinds, limit - out.length, seen, false));
      }
    }

    const get = this.db.prepare("SELECT * FROM docs WHERE id = ?");
    return out.map(({ id, r, loose, needles }) => {
      const d = get.get(id) as unknown as Row;
      return {
        kind: d.kind,
        lang: d.lang,
        href: d.href,
        title: d.title,
        sub: d.sub,
        snippet: makeSnippet(d, needles, loose),
        score: Math.round(-r * 1000) / 1000,
      };
    });
  }

  /** 一個查詢（已解析）的命中列：詞組命中在前、鬆散命中補後面；seen（已經收進結果的文件）略過，新收的會加進 seen；allowLoose＝false 時只收詞組命中（同義詞變體用）。最多 limit 筆 */
  private rowsFor(parsed: ParsedQuery, lang: SearchLang, kinds: readonly SearchKind[], limit: number, seen: Set<number>, allowLoose: boolean) {
    type Row0 = { id: number; r: number; loose: boolean; needles: string[] };
    const rows: Row0[] = [];
    const take = (found: { id: number; r: number }[], loose: boolean) => {
      for (const x of found) {
        if (rows.length >= limit) break;
        if (seen.has(x.id)) continue;
        seen.add(x.id);
        rows.push({ ...x, loose, needles: parsed.needles });
      }
    };
    if (parsed.match) {
      // 候選多撈一些（seen 會濾掉一部分），最後還是只收 limit 筆
      take(this.ftsRows(parsed.match, lang, kinds, limit + seen.size), false);
      // 中文使用者常不打空格（「高雄福岡航班」），整段漢字當詞組找不到「高雄小港機場到福岡的航班」。
      // 詞組命中不到 limit 筆時（含 0 筆）退一步，排在詞組命中之後、去重：先用「任一 bigram 命中」撈候選，
      // 再要求每一段漢字的 bigram 整篇涵蓋夠多（至少 2 個、至少一半）；排序用「欄位加權涵蓋分數」（標題 10／標籤 6／摘要 4／內文 1，looseScore），同分才照 bm25。
      // 選「少於 limit」而不是「0 筆」：只有 1～2 筆詞組命中時，後面還有空位，補查的結果有價值；
      // 詞組命中夠多（≥ limit）就不查第二次，常見的有空格查詢、熱門詞都不受影響。
      if (allowLoose && rows.length < limit && parsed.loose) {
        const fields = this.db.prepare("SELECT l_title AS title, l_tags AS tags, l_summary AS summary, l_body AS body FROM docs WHERE id = ?");
        const extra = this.ftsRows(parsed.loose.match, lang, kinds, LOOSE_CANDIDATES)
          .filter((x) => !seen.has(x.id))
          .map((x) => ({ ...x, cover: looseScore(fields.get(x.id) as unknown as FieldTexts, parsed.loose!.runs, WEIGHTS) }))
          .filter((x) => x.cover > 0)
          .sort((a, b) => b.cover - a.cover); // 穩定排序：同分維持 bm25 順序
        take(extra, true);
      }
    } else if (parsed.lone.length) {
      take(this.searchLoneChars(parsed.lone, lang, kinds, limit + seen.size), false);
    }
    return rows;
  }

  private ftsRows(match: string, lang: SearchLang, kinds: readonly SearchKind[], limit: number) {
    const kindSql = kinds.length ? `AND d.kind IN (${kinds.map(() => "?").join(",")})` : "";
    return this.db
      .prepare(
        `SELECT d.id AS id, bm25(fts, ${WEIGHTS.title}, ${WEIGHTS.tags}, ${WEIGHTS.summary}, ${WEIGHTS.body}) AS r
         FROM fts JOIN docs d ON d.id = fts.rowid
         WHERE fts MATCH ? AND d.lang = ? ${kindSql}
         ORDER BY r, d.date DESC, d.id LIMIT ?`,
      )
      .all(match, lang, ...kinds, limit) as { id: number; r: number }[];
  }

  /**
   * 只有單一漢字的查詢（「福」「雨」）沒有 bigram 可比，退回 LIKE（instr）：全部文件才幾百筆，掃一遍不到 1 毫秒。
   * 分數照舊規則：標題 10、標籤 6、摘要 4、內文 1，每個字都要出現（AND）；回傳的 r 取負值跟 bm25 同方向。
   */
  private searchLoneChars(chars: string[], lang: SearchLang, kinds: readonly SearchKind[], limit: number) {
    const kindSql = kinds.length ? `AND kind IN (${kinds.map(() => "?").join(",")})` : "";
    const terms = chars.map(() => `(instr(l_title, ?) > 0 OR instr(l_tags, ?) > 0 OR instr(l_summary, ?) > 0 OR instr(l_body, ?) > 0)`).join(" AND ");
    const score = chars
      .map(() => `(instr(l_title, ?) > 0) * ${WEIGHTS.title} + (instr(l_tags, ?) > 0) * ${WEIGHTS.tags} + (instr(l_summary, ?) > 0) * ${WEIGHTS.summary} + (instr(l_body, ?) > 0) * ${WEIGHTS.body}`)
      .join(" + ");
    const each = (c: string) => [c, c, c, c];
    return this.db
      .prepare(`SELECT id, -(${score}) AS r FROM docs WHERE lang = ? ${kindSql} AND ${terms} ORDER BY r, date DESC, id LIMIT ?`)
      .all(...chars.flatMap(each), lang, ...kinds, ...chars.flatMap(each), limit) as { id: number; r: number }[];
  }

  close() {
    this.db.close();
  }
}

/**
 * 命中處前後各 40 字：先找內文，沒有再找摘要；找不到（只命中標題、標籤）回 null。
 * partial＝鬆散命中（漢字不連續）：整段找不到，就拿每一段漢字「在文中找得到的最長片段（至少 2 字）」，取最長的那個當反白。
 */
export function makeSnippet(d: Pick<SearchDoc, "body" | "summary">, needles: string[], partial = false): SearchSnippet | null {
  for (const text of [d.body, d.summary]) {
    const lower = text.normalize("NFKC").toLowerCase(); // 跟切字同一套正規化（內文有全形字也找得到）
    // NFKC、小寫偶爾會改變長度（İ、㈱），位置對不上時寧可不標，也不要切到錯的地方
    if (lower.length !== text.length) continue;
    let best: { at: number; len: number } | null = null;
    for (const n of needles) {
      const at = lower.indexOf(n);
      if (at >= 0) {
        // 整段命中：照原本的規則，第一個找到的詞就用
        best = { at, len: n.length };
        break;
      }
      if (!partial) continue;
      const piece = longestPiece(lower, n);
      if (piece && (!best || piece.len > best.len)) best = piece;
    }
    if (!best) continue;
    const end = best.at + best.len;
    return {
      before: (best.at > SNIPPET_CONTEXT ? "…" : "") + text.slice(Math.max(0, best.at - SNIPPET_CONTEXT), best.at),
      match: text.slice(best.at, end),
      after: text.slice(end, end + SNIPPET_CONTEXT) + (end + SNIPPET_CONTEXT < text.length ? "…" : ""),
    };
  }
  return null;
}

/** needle 的子字串裡，在 text 中找得到的最長那段（至少 2 字，只對漢字／假名段有意義）；needle 很短（一段話不超過幾十字），逐一試就夠 */
function longestPiece(text: string, needle: string): { at: number; len: number } | null {
  const chars = Array.from(needle);
  // 片段最長 8 字（反白一段夠了；沒有上限時是「長度平方」次的 indexOf，需求上限見 tokenize.ts 的 MAX_QUERY_RUN）
  for (let len = Math.min(chars.length - 1, MAX_PIECE); len >= 2; len--) {
    for (let from = 0; from + len <= chars.length; from++) {
      const piece = chars.slice(from, from + len).join("");
      const at = text.indexOf(piece);
      if (at >= 0) return { at, len: piece.length };
    }
  }
  return null;
}
