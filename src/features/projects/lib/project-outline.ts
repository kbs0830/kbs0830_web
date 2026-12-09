import { detailCharts, type CaseStudy, type ProjectDetail } from "@/features/projects/lib/projects";

// 作品頁的 case study 版型（2026-12-01 改版，待辦「作品頁統一成 case study 版型」）：
// 既有內容只「歸位」、不改寫——背景與問題 → 做法 → 結果 → 學到的，某一段沒內容就不出現。
//   背景與問題：caseStudy.problem
//   做法：關鍵決定（caseStudy.decisions）→ 架構圖 → 技術段落（sections，沒標 part 的）→ 取捨與限制（caseStudy.tradeoffs，原本就排在決定跟成果之間）
//   段落可以帶自己的圖（section.diagram，2026-12-08）：畫在那段的條列前面。整份有兩張以上的圖時自動編號「圖 1、圖 2…」（架構圖先），只有一張不編
//   結果：caseStudy.results → 標了 part: "result" 的段落（AQI 的測試結果、SQL 抓到參考答案的錯、均線的 2024 實際回測）
//   學到的：caseStudy.lessons（目前沒有作品有，等使用者提供）
// 沒有 caseStudy 的學習記錄（school、vocational-records）是「一門課一段」的清單，套不進四段，照原本每段一個大標題。
// 段落歸哪一段看中文那份（detail）的 part；英文版同一個位置的段落跟著走（en/projects.test.ts 擋中英段落數一樣）。
// 這裡只算結構（標題、id、放什麼），畫面在 features/projects/components/project/。Server／測試都能用，不讀檔。

type Section = ProjectDetail["sections"][number];

export type Block =
  | { type: "text"; text: string }
  | { type: "bullets"; items: string[] }
  | { type: "decisions"; items: CaseStudy["decisions"] }
  | { type: "diagram"; chart: string; caption?: string; figure?: number }
  | { type: "section"; section: Section; figure?: number };

export interface OutlineSub {
  id: string;
  zh: string;
  en: string;
  block: Block;
}

export interface OutlinePart {
  id: string;
  zh: string;
  en: string;
  /** 大標題底下、小標題之前的內容（背景那段文字、結果的條列） */
  lead?: Block;
  subs: OutlineSub[];
}

/** 目錄門檻：內文（不含架構圖原始碼）至少這麼多字才放目錄，短的頁面一眼看得完不需要。
 *  2026-12-01 實際分布：AQI、SQL、垃圾撿拾機、高工學習記錄 1,100～1,340 字（手機約 3～4 個畫面），其他 1,500～3,300 字 */
export const TOC_MIN_CHARS = 1500;

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * @param zh   中文那份 detail（決定段落歸位、id 用它的英文標題，中英兩版網址的 #錨點一樣）
 * @param shown 要顯示的那份（中文頁＝zh，英文頁＝features/projects/lib/en/projects.ts 那份）
 */
export function buildProjectOutline(zh: ProjectDetail, shown: ProjectDetail): OutlinePart[] {
  const used = new Set<string>();
  const uniqueId = (base: string) => {
    let id = base;
    for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
    used.add(id);
    return id;
  };
  // 段落的中英標題。英文頁（shown 是英文那份）的 heading 本身就是英文；中文頁 headingEn 沒寫的（例：活動報名系統的「API」）英文就用 heading
  const english = shown !== zh;
  const sectionTitle = (i: number) => {
    const s = shown.sections[i];
    return { zh: s.heading, en: english ? s.heading : (s.headingEn ?? s.heading) };
  };
  const sectionId = (i: number) => uniqueId(slugify(zh.sections[i].headingEn ?? zh.sections[i].heading) || `section-${i + 1}`);

  // 圖的編號：整份兩張以上才編（只有一張的作品照舊不編）
  let figures = 0;
  const numbered = detailCharts(shown).length > 1;
  const nextFigure = () => (numbered ? ++figures : undefined);
  const sectionBlock = (section: Section): Block => ({ type: "section", section, ...(section.diagram ? { figure: nextFigure() } : {}) });

  const cs = shown.caseStudy;
  if (!cs) {
    // 學習記錄：一段一個大標題
    return shown.sections.map((section, i) => ({
      ...sectionTitle(i),
      id: sectionId(i),
      subs: [],
      lead: sectionBlock(section),
    }));
  }

  // 固定的大標題先佔 id，段落標題撞名時（AQI 的「結果 · Results」）段落那個加 -2
  for (const id of ["background", "approach", "decisions", "architecture", "tradeoffs", "results", "lessons"]) used.add(id);

  const parts: OutlinePart[] = [];
  parts.push({ id: "background", zh: "背景與問題", en: "Background", lead: { type: "text", text: cs.problem }, subs: [] });

  const approach: OutlinePart = { id: "approach", zh: "做法", en: "Approach", subs: [] };
  const results: OutlinePart = { id: "results", zh: "結果", en: "Results", subs: [] };
  if (cs.decisions.length > 0) approach.subs.push({ id: "decisions", zh: "關鍵決定", en: "Key decisions", block: { type: "decisions", items: cs.decisions } });
  if (shown.architectureDiagram)
    approach.subs.push({
      id: "architecture",
      zh: "架構圖",
      en: "Architecture",
      block: { type: "diagram", chart: shown.architectureDiagram, caption: shown.architectureCaption, figure: nextFigure() },
    });

  shown.sections.forEach((section, i) => {
    const part = zh.sections[i].part === "result" ? results : approach;
    let title = sectionTitle(i);
    // 改名一律看中文那份，中英兩頁才會一致：
    // 上面已經有「架構圖 · Architecture」時，條列的「架構 · Architecture」改叫「架構細節」，不然兩個標題緊鄰像重複（2026-11-29 沿用）
    const z = zh.sections[i];
    if (zh.architectureDiagram && (z.headingEn ?? z.heading) === "Architecture") title = { zh: "架構細節", en: "Details" };
    // 段落標題跟它所在的大標題同名（AQI 的「做法」「結果」）：小標題改叫「○○細節」
    else if (z.heading === part.zh || z.headingEn === part.en) title = { zh: `${part.zh}細節`, en: "Details" };
    part.subs.push({ ...title, id: sectionId(i), block: sectionBlock(section) });
  });

  if (cs.tradeoffs && cs.tradeoffs.length > 0) approach.subs.push({ id: "tradeoffs", zh: "取捨與限制", en: "Trade-offs", block: { type: "bullets", items: cs.tradeoffs } });
  if (cs.results.length > 0) results.lead = { type: "bullets", items: cs.results };

  if (approach.subs.length > 0) parts.push(approach);
  if (results.lead || results.subs.length > 0) parts.push(results);
  if (cs.lessons && cs.lessons.length > 0) parts.push({ id: "lessons", zh: "學到的", en: "Lessons", lead: { type: "bullets", items: cs.lessons }, subs: [] });
  return parts;
}

/** 內文字數（所有文字欄位加總，不含圖的 Mermaid 原始碼；圖的標題、圖說算）：決定要不要放目錄 */
export function detailTextLength(detail: ProjectDetail): number {
  const count = (v: unknown): number =>
    typeof v === "string"
      ? v.length
      : Array.isArray(v)
        ? v.reduce((n: number, x) => n + count(x), 0)
        : v && typeof v === "object"
          ? Object.entries(v).reduce((n: number, [k, x]) => n + (k === "chart" ? 0 : count(x)), 0)
          : 0;
  return count({ ...detail, architectureDiagram: undefined });
}

/** 目錄要不要出現：中文那份夠長（中英兩頁一致）、而且至少有 4 個標題 */
export function needsToc(zh: ProjectDetail, parts: OutlinePart[]): boolean {
  return detailTextLength(zh) >= TOC_MIN_CHARS && parts.reduce((n, p) => n + 1 + p.subs.length, 0) >= 4;
}
