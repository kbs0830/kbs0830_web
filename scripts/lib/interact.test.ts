import { describe, expect, it } from "vitest";
import { line, stepsFor, summary } from "./interact.mjs";

// 按鈕／動畫檢查的步驟清單（2026-12-01 從 phone-interact.mjs 搬到 lib/interact.mjs，手機、桌機共用）。
// 手機那條路只有在 A21s 亮著、解鎖時才跑得到，搬家當天手機正被另一輪測試占用——所以用測試釘住：
// 手機要跑的步驟、順序、每一步在哪一頁，跟搬家前一模一樣；之後幫桌機加步驟也不會不小心改到手機的。
const PHONE: [string, string[]][] = [
  // 2026-12-07 首頁改版第二批：About 分頁搬到 /about、作品篩選搬到 /projects；步驟名稱與總數（23）不變，只是換了頁（手機：步驟跟著原本的順序，只是中間多切兩頁）
  ["/", ["首頁選單：打開", "首頁選單：收起", "快速跳轉：打開", "快速跳轉：點外面關掉", "主題切換：換到另一個", "主題切換：換回來", "返回頂端", "作品卡 → 詳細頁（標題 morph）"]],
  ["/about", ["About 分頁：切到技能", "About 技能分類：展開", "About 分頁：切到足跡"]],
  ["/projects", ["作品篩選：選一個標籤", "作品篩選：取消"]],
  // 2026-12-02 記事改版：「依主題展開」換成「點主題換到主題頁」（放在子頁選單之後）
  ["/blog", ["記事：系列卡展開", "記事：搜尋", "子頁選單：打開", "子頁選單：收起", "記事：點主題換到主題頁"]],
  ["/blog/task-scheduler-72-hours", ["文章：目錄展開", "文章：下一篇（方向動畫）"]],
  ["/tools/election-map", ["選舉地圖：切到總統", "選舉地圖：明細抽屜打開", "選舉地圖：明細抽屜收起"]],
];

const names = (kind: string, only: string[] = []) => stepsFor(kind, only).map((g) => [g.path, g.steps.map((s) => s.name)]);

describe("按鈕檢查的步驟清單", () => {
  it("手機：23 步，頁面、名稱、順序跟搬家前一樣", () => {
    expect(names("phone")).toEqual(PHONE);
    expect(stepsFor("phone").flatMap((g) => g.steps)).toHaveLength(23);
  });

  it("桌機：手機那些步驟除了底部抽屜都照做，另外有滑鼠、鍵盤的步驟", () => {
    const desktop = stepsFor("desktop").flatMap((g) => g.steps.map((s) => s.name));
    const phone = PHONE.flatMap(([, steps]) => steps);
    // 抽屜是手機版面才有的按鈕
    expect(phone.filter((n) => !desktop.includes(n))).toEqual(["選舉地圖：明細抽屜打開", "選舉地圖：明細抽屜收起"]);
    for (const n of ["Hero 名字：滑鼠移上去解碼", "鍵盤 Ctrl+K：快速跳轉打開", "hover：選單鈕", "Tab 鍵：走 15 個元素都看得到對焦框"]) expect(desktop).toContain(n);
    // 手機不做任何桌機專屬的步驟
    expect(stepsFor("phone").flatMap((g) => g.steps.map((s) => s.name)).filter((n) => /^hover：|^鍵盤|^Tab|^Hero|^導覽列/.test(n))).toEqual([]);
  });

  it("共用的步驟在桌機上的相對順序不變（狀態是一步接一步的：先打開才能收起）", () => {
    const desktop = stepsFor("desktop").flatMap((g) => g.steps.map((s) => s.name));
    const shared = PHONE.flatMap(([, steps]) => steps).filter((n) => desktop.includes(n));
    expect(desktop.filter((n) => shared.includes(n))).toEqual(shared);
  });

  it("--only：只留名稱含那些字的步驟，沒有步驟的頁整組拿掉", () => {
    expect(names("phone", ["選單"])).toEqual([
      ["/", ["首頁選單：打開", "首頁選單：收起"]],
      ["/blog", ["子頁選單：打開", "子頁選單：收起"]],
    ]);
    expect(names("phone", ["沒有這個步驟"])).toEqual([]);
  });

  it("每一步都有 act、expect、settle", () => {
    for (const kind of ["phone", "desktop"]) {
      for (const s of stepsFor(kind).flatMap((g) => g.steps)) {
        expect(typeof s.act, s.name).toBe("function");
        expect(typeof s.expect, s.name).toBe("function");
        expect(s.settle, s.name).toBeGreaterThan(0);
      }
    }
  });
});

describe("按鈕檢查的輸出", () => {
  const step = { name: "首頁選單：打開", ok: true, responseMs: 56, responseBy: "pointerup", screen: { frames: 100, janky: 5, maxMs: 38, stalls: 0 }, loaf50: 0, loafMax: 0, errors: [] };

  it("手機那一行跟搬家前的格式一樣（看停頓）；桌機多印 Chrome 判定的掉格數", () => {
    expect(line(step)).toBe("✓ 首頁選單：打開                回應 56ms（pointerup）｜螢幕 100 格、最長間隔 38ms、>50ms 停頓 0｜主執行緒 >50ms 0（最長 0ms）");
    expect(line(step, "desktop")).toContain("螢幕 100 格、掉格 5、最長間隔 38ms");
  });

  it("沒過的步驟會寫原因；整步丟例外（沒有量到任何數字）只印原因", () => {
    expect(line({ ...step, ok: false, why: "aria-expanded 沒變 true" })).toMatch(/^✗ .*｜aria-expanded 沒變 true$/);
    expect(line({ name: "記事：搜尋", ok: false, why: "找不到要按的元素（不在畫面上）" })).toBe("✗ 記事：搜尋：找不到要按的元素（不在畫面上）");
  });

  it("summary.md：手機的開頭跟搬家前一樣，桌機多一行裝置說明", () => {
    const phone = summary([step], { title: "手機按鈕／動畫檢查", stamp: "2026-12-01T00-00-00", base: "https://kbs0830.com", dark: true });
    expect(phone.split("\n").slice(0, 4)).toEqual([
      "# 手機按鈕／動畫檢查 2026-12-01T00-00-00",
      "",
      "- 網站：https://kbs0830.com（深色模式）",
      "- 回應：Event Timing（跟 INP 同一種量法），<16 表示不到 16ms（瀏覽器不回報更短的）。螢幕：動畫時間窗內 SurfaceFlinger 的影格數／最長間隔 ms／>50ms 停頓次數",
    ]);
    expect(phone).toContain("| 首頁選單：打開 | ✓ | 56（pointerup） | 100／38／0 | 0（0） | — |");
    const desktop = summary([step], { title: "桌機按鈕／動畫檢查", stamp: "x", base: "https://kbs0830.com", dark: false, kind: "desktop", notes: ["裝置：桌機"] });
    expect(desktop).toContain("- 裝置：桌機\n- 回應：");
    expect(desktop).toContain("| 首頁選單：打開 | ✓ | 56（pointerup） | 100／5／38 | 0（0） | — |");
  });
});
