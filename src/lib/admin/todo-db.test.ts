import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { __closeDb, getDb, listDecisions, listTodos, logEvent, recentEvents, recentLogins, recordLogin, saveDecision, sql, tx } from "@/lib/admin/db";
import { parseTodo, readTodo } from "@/lib/admin/todo";

const md = [
    "# TODO",
    "## 🙋 你要動手的",
    "- [ ] **登入 `gh`**（11/25）：桌機跑 `gh auth login`",
    "  - [ ] **縮排的不算**：說明",
    "## ⚙️ 還沒做的點子",
    "**B. 網站功能（🟧／🟩）**",
    "- [ ] **B16. 稀有機型首頁提示** 🟩：雷達收到 747 就提示，說明裡的 🙋 不算",
    "- [ ] **E1. `/hire` 接案頁** ⭐ 🟧 🙋：[make-money](make-money.md) 階段一",
    "- [x] **B1. 做完的不算**：x",
    "- [ ] **A2. 停電也不斷線 ⭐ 🙋**（設計好了）：說明",
    "  - **做法**：Tunnel 接兩個來源",
    "    → 細節第二層",
    "### 🟥 A9 大段設計（11/25）",
    "**進度**：做一半",
    "**門禁（兩層）**",
    "| a | b |",
    "**C. 維運**",
    "## 評估過、先不做",
    "- **I3. 轉貼到別的平台**（11/25）：不做，理由在這",
    "  補充理由",
  ].join("\r\n");

describe("parseTodo", () => {

  it("編號、大小、🙋、⭐、分區都抓對", () => {
    const items = parseTodo(md);
    expect(items.map((i) => i.id)).toEqual(["t:登入 gh", "B16", "E1", "A2", "A9", "I3"]);
    expect(items[3]).toMatchObject({ title: "停電也不斷線", recommended: true, needsYou: true });
    expect(items[0]).toMatchObject({ section: "你要動手的", needsYou: false, size: null });
    expect(items[1]).toMatchObject({ code: "B16", title: "稀有機型首頁提示", size: "S", needsYou: false, group: "B. 網站功能" });
    expect(items[2]).toMatchObject({ title: "/hire 接案頁", size: "M", needsYou: true, recommended: true, summary: "make-money 階段一" });
  });

  it("子項目、### 大段、評估過不做的都收進 detail／status", () => {
    const items = parseTodo(md);
    const a2 = items.find((i) => i.id === "A2")!;
    expect(a2.detail).toBe("（設計好了）：說明\n- **做法**：Tunnel 接兩個來源\n  → 細節第二層");
    expect(a2.summary).toBe("說明");
    const a9 = items.find((i) => i.id === "A9")!;
    expect(a9).toMatchObject({ title: "大段設計", size: "L", status: "open" });
    expect(a9.detail).toContain("**門禁（兩層）**");
    expect(a9.detail).toContain("| a | b |");
    expect(a9.summary).toBe("做一半");
    expect(items.find((i) => i.id === "I3")).toMatchObject({ status: "dropped", detail: "（11/25）：不做，理由在這\n補充理由" });
  });

  it("TODO.md 已經搬進資料庫：現在的檔案解析不出待辦（不會被誤匯入）", () => {
    expect(parseTodo(fs.readFileSync("TODO.md", "utf8"))).toEqual([]);
  });
});

describe("admin db", () => {
  beforeEach(() => vi.stubEnv("ADMIN_DB_FILE", ":memory:"));
  afterEach(() => { __closeDb(); vi.unstubAllEnvs(); });

  it("存、改、清掉決定，操作都有紀錄", () => {
    expect(saveDecision("B16", "now", "  先做這個 ", 1000)).toEqual({ itemId: "B16", choice: "now", note: "先做這個", updatedAt: 1000 });
    saveDecision("B16", "later", "", 2000);
    expect(listDecisions()).toEqual([{ itemId: "B16", choice: "later", note: "", updatedAt: 2000 }]);
    saveDecision("E1", null, "只有備註", 3000);
    expect(listDecisions().map((d) => d.itemId)).toEqual(["E1", "B16"]);
    expect(saveDecision("B16", null, " ", 4000)).toBeNull();
    expect(listDecisions().map((d) => d.itemId)).toEqual(["E1"]);
    expect(recentEvents().map((e) => e.action)).toEqual(["decision.clear", "decision.set", "decision.set", "decision.set"]);
  });

  it("todos 表是空的 → 從 TODO_FILE 匯入一次，之後讀資料庫", () => {
    const file = path.join(os.tmpdir(), `todo-import-${process.pid}.md`);
    fs.writeFileSync(file, md);
    vi.stubEnv("TODO_FILE", file);
    const first = readTodo();
    fs.rmSync(file);
    expect(first.map((i) => i.id)).toEqual(["t:登入 gh", "B16", "E1", "A2", "A9"]);
    expect(first.every((i) => i.status === "open")).toBe(true);
    expect(readTodo({ all: true }).some((i) => i.status === "dropped")).toBe(true);
    vi.stubEnv("TODO_FILE", "不存在.md");
    expect(readTodo().length).toBe(first.length); // 已經在資料庫了，不再讀檔
    expect(listTodos()[0].sort).toBe(10);
    expect(recentEvents().map((e) => e.action)).toContain("todo.import");
  });

  it("choice 不是三種之一 → 資料庫擋下", () => {
    expect(() => saveDecision("B16", "maybe" as never, "", 1)).toThrow();
  });

  it("tx：中途出錯整個復原；裡面再呼叫 logEvent 不會開第二層交易", () => {
    expect(() =>
      tx(() => {
        logEvent("a");
        logEvent("b");
        throw new Error("boom");
      }),
    ).toThrow("boom");
    expect(recentEvents()).toEqual([]);
    expect(getDb().isTransaction).toBe(false);
    tx(() => logEvent("c"));
    expect(recentEvents().map((e) => e.action)).toEqual(["c"]);
  });

  it("sql：同一句只 prepare 一次；換連線後重新 prepare", () => {
    const s = sql("SELECT 1 AS one");
    expect(sql("SELECT 1 AS one") === s).toBe(true);
    __closeDb();
    // 舊連線關掉後舊的 statement 已經 finalize（碰它的屬性會丟錯），只比對是不是同一個物件
    expect(sql("SELECT 1 AS one") === s).toBe(false);
    expect(sql("SELECT 1 AS one").get()).toEqual({ one: 1 });
  });

  it("migration 7 拿掉沒用的 admin_log_at 索引", () => {
    const names = (getDb().prepare("SELECT name FROM sqlite_schema WHERE type = 'index'").all() as { name: string }[]).map((r) => r.name);
    expect(names).not.toContain("admin_log_at");
    expect(names).toContain("todos_status_sort");
    expect((getDb().prepare("PRAGMA user_version").get() as { user_version: number }).user_version).toBe(7);
  });
});

describe("登入紀錄（G3）", () => {
  beforeEach(() => vi.stubEnv("ADMIN_DB_FILE", ":memory:"));
  afterEach(() => { __closeDb(); vi.unstubAllEnvs(); });

  it("同一個 session 只算一筆，頁數累加、最後時間更新", () => {
    recordLogin({ session: "access:u1:100", via: "access", email: "a@b.c", country: "TW", device: "手機 · iOS · Safari" }, 1000);
    recordLogin({ session: "access:u1:100", via: "access", email: "a@b.c", country: null, device: "手機 · iOS · Safari" }, 5000);
    recordLogin({ session: "local:2026-11-26", via: "local", device: "桌機 · Windows · Chrome" }, 3000);
    const rows = recentLogins();
    expect(rows.map((r) => r.session)).toEqual(["access:u1:100", "local:2026-11-26"]);
    expect(rows[0]).toMatchObject({ views: 2, first_at: 1000, last_at: 5000, country: "TW" });
  });
});
