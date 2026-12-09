import "server-only";
import { DatabaseSync } from "node:sqlite";
import { indexText, parseQuery } from "./tokenize";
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
   * 查詢：回傳最多 limit 筆（bm25 由好到壞，同分新的在前）。lang 只回那個語言的內容；kinds 空陣列＝不限種類。
   * 空字串、只有符號回 []。
   */
  search(q: string, opts: { lang: SearchLang; kinds?: readonly SearchKind[]; limit?: number }): SearchResult[] {
    const limit = Math.max(1, Math.min(opts.limit ?? 10, 50));
    const parsed = parseQuery(q);
    const kinds = opts.kinds ?? [];
    const kindSql = kinds.length ? `AND d.kind IN (${kinds.map(() => "?").join(",")})` : "";

    let rows: { id: number; r: number }[];
    if (parsed.match) {
      rows = this.db
        .prepare(
          `SELECT d.id AS id, bm25(fts, ${WEIGHTS.title}, ${WEIGHTS.tags}, ${WEIGHTS.summary}, ${WEIGHTS.body}) AS r
           FROM fts JOIN docs d ON d.id = fts.rowid
           WHERE fts MATCH ? AND d.lang = ? ${kindSql}
           ORDER BY r, d.date DESC, d.id LIMIT ?`,
        )
        .all(parsed.match, opts.lang, ...kinds, limit) as { id: number; r: number }[];
    } else if (parsed.lone.length) {
      rows = this.searchLoneChars(parsed.lone, opts.lang, kinds, limit);
    } else {
      return [];
    }

    const get = this.db.prepare("SELECT * FROM docs WHERE id = ?");
    return rows.map(({ id, r }) => {
      const d = get.get(id) as unknown as Row;
      return {
        kind: d.kind,
        lang: d.lang,
        href: d.href,
        title: d.title,
        sub: d.sub,
        snippet: makeSnippet(d, parsed.needles),
        score: Math.round(-r * 1000) / 1000,
      };
    });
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

/** 命中處前後各 40 字：先找內文，沒有再找摘要；找不到（只命中標題、標籤）回 null */
export function makeSnippet(d: Pick<SearchDoc, "body" | "summary">, needles: string[]): SearchSnippet | null {
  for (const text of [d.body, d.summary]) {
    const lower = text.normalize("NFKC").toLowerCase(); // 跟切字同一套正規化（內文有全形字也找得到）
    // NFKC、小寫偶爾會改變長度（İ、㈱），位置對不上時寧可不標，也不要切到錯的地方
    if (lower.length !== text.length) continue;
    for (const n of needles) {
      const at = lower.indexOf(n);
      if (at < 0) continue;
      const end = at + n.length;
      return {
        before: (at > SNIPPET_CONTEXT ? "…" : "") + text.slice(Math.max(0, at - SNIPPET_CONTEXT), at),
        match: text.slice(at, end),
        after: text.slice(end, end + SNIPPET_CONTEXT) + (end + SNIPPET_CONTEXT < text.length ? "…" : ""),
      };
    }
  }
  return null;
}
