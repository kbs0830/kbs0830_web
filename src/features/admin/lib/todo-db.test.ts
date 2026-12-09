import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { __closeDb, getDb, listDecisions, logEvent, recentEvents, recentLogins, recordLogin, saveDecision, sql, tx } from "@/features/admin/lib/db";
import { readTodo } from "@/features/admin/lib/todo";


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

  it("readTodo 讀資料庫：預設只有還沒做的、all 含完成；摘要拿掉開頭的（日期）跟「進度：」", () => {
    expect(readTodo()).toEqual([]);
    const add = sql(
      "INSERT INTO todos (id, code, title, detail, section, grp, size, needs_you, recommended, status, sort, created_at, updated_at) VALUES (?, ?, ?, ?, '點子', NULL, ?, 0, 0, ?, ?, 0, 0)",
    );
    add.run("B16", "B16", "稀有機型提示", "（11/25）**進度**：雷達收到 747 就提示\n- 子項目", "S", "open", 10);
    add.run("t:做完的", null, "做完的", "x", null, "done", 20);
    expect(readTodo().map((i) => [i.id, i.summary])).toEqual([["B16", "雷達收到 747 就提示"]]);
    expect(readTodo({ all: true }).map((i) => i.status)).toEqual(["open", "done"]);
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
    expect((getDb().prepare("PRAGMA user_version").get() as { user_version: number }).user_version).toBe(8);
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
