import "server-only";
import { listTodos, type TodoRow } from "@/features/admin/lib/db";

// 站長後台的待辦（TODO G1「決策表」，2026-11-26）：正本是 data/admin.db 的 todos 表。
// 新增／完成都寫資料庫：Claude 用 `node scripts/admin-db.js todo …`（見那支的說明），使用者在 /admin/todo 選先做／之後／不做。
// 2026-11-30 拿掉當初從 TODO.md 一次匯入用的解析（parseTodo），TODO.md 也刪了；舊版在 git 歷史（128ccd9）。

type Size = "L" | "M" | "S";
type TodoStatus = "open" | "done" | "dropped";
export type TodoItem = {
  id: string;
  code: string | null;
  title: string;
  /** 一行摘要（列表用） */
  summary: string;
  /** 完整說明（markdown：第一行的說明＋底下縮排的子項目），後台點開看 */
  detail: string;
  section: string;
  group: string | null;
  size: Size | null;
  needsYou: boolean;
  recommended: boolean;
  status: TodoStatus;
  doneAt?: number | null;
  /** 有比摘要更多的說明（列表頁不帶 detail 時，用這個決定要不要顯示「完整說明」） */
  more?: boolean;
  /** Claude 在說明裡留了問題要使用者回答（`> **Claude 問…` 的引用行），列表上用紫色標籤提醒 */
  asked?: boolean;
};

/** 拿掉 markdown 標記（粗體、行內程式碼、連結），留純文字 */
const plain = (s: string) =>
  s
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\*\*|`/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** 一行摘要：說明的第一行，拿掉開頭的「（日期、使用者原話）」跟「**進度**：」這類前綴；第一行只剩括號就往下一行找 */
const summarize = (detail: string) => {
  const strip = (l: string) => {
    let s = plain(l).replace(/^[-*]\s+/, "");
    if (s.startsWith("（")) {
      let depth = 0, end = -1;
      for (let i = 0; i < s.length; i++) {
        if (s[i] === "（") depth++;
        else if (s[i] === "）" && --depth === 0) { end = i; break; }
      }
      if (end >= 0) s = s.slice(end + 1);
    }
    s = s.replace(/^[：:\s]+/, "");
    const colon = s.indexOf("：");
    if (colon >= 0 && colon <= 8) s = s.slice(colon + 1).trim(); // 「進度：」「做法：」這種短前綴
    return s;
  };
  let first = "";
  for (const l of detail.split("\n")) {
    first = strip(l);
    if (first) break;
  }
  return first.length > 140 ? `${first.slice(0, 140)}…` : first;
};

const fromRow = (r: TodoRow): TodoItem => ({
  id: r.id, code: r.code, title: r.title, summary: summarize(r.detail), detail: r.detail,
  section: r.section, group: r.grp, size: r.size, needsYou: !!r.needs_you, recommended: !!r.recommended,
  status: r.status, doneAt: r.done_at,
});

/** 讀資料庫裡的待辦（預設只有還沒做的）；資料庫讀不到就當沒有 */
export function readTodo({ all = false }: { all?: boolean } = {}): TodoItem[] {
  try {
    const items = listTodos().map(fromRow);
    return all ? items : items.filter((i) => i.status === "open");
  } catch {
    return [];
  }
}

/** 說明比摘要多：有子項目、或第一行被截斷 */
const hasMoreDetail = (i: Pick<TodoItem, "detail" | "summary">) =>
  i.detail.includes("\n") || i.summary.endsWith("…") || i.detail.replace(/\s/g, "").length > i.summary.replace(/\s/g, "").length + 12;

/**
 * 列表頁用：拿掉完整說明，只留 more 旗標（2026-11-26 使用者：「admin 後台開始卡了」——90 項的完整說明一起塞進頁面，一頁 370 KB）。
 * 點「完整說明」時才打 GET /api/admin/decisions?detail=<id> 拿全文
 */
export const withoutDetail = (items: TodoItem[]): TodoItem[] =>
  items.map((i) => ({ ...i, detail: "", more: hasMoreDetail(i), asked: i.status === "open" && /^>\s*\*\*Claude 問/m.test(i.detail) }));
