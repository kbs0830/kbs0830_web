import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_TERMS_PER_DAY, readSearchSummary, recordSearch, recordSearchClick } from "@/features/stats/lib/site-search";
import { cleanSearchTerm, isClickTarget } from "@/features/stats/lib/site-search-term";

describe("搜尋字清理（site-search-term）", () => {
  it("正規化：全形轉半形、小寫、空白收成一個", () => {
    expect(cleanSearchTerm("  Ｆｕｋｕｏｋａ   天氣 ")).toBe("fukuoka 天氣");
  });
  it("太短、太長、不是字串不收", () => {
    expect(cleanSearchTerm("a")).toBeNull();
    expect(cleanSearchTerm("x".repeat(41))).toBeNull();
    expect(cleanSearchTerm(42)).toBeNull();
    expect(cleanSearchTerm("日本")).toBe("日本");
  });
  it("像個資的不收：email、網址、長數字、只有符號", () => {
    for (const bad of ["me@example.com", "https://example.com/a", "www.example.com", "example.com", "0912 345 678", "A123456789", "請問 12345678", "!!!", "ab\u0000cd"]) {
      // A123456789 是 9 位連續數字夾字母：數字不夠連續 6 位以上才放行，所以這條單獨檢查
      if (bad === "A123456789") expect(cleanSearchTerm(bad)).toBeNull();
      else expect(cleanSearchTerm(bad), bad).toBeNull();
    }
    expect(cleanSearchTerm("2027 連假")).toBe("2027 連假");
  });
  it("會動到原型的字不收", () => {
    for (const bad of ["__proto__", "constructor", "prototype"]) expect(cleanSearchTerm(bad), bad).toBeNull();
  });
  it("點擊目標只收站內路徑", () => {
    expect(isClickTarget("/tools/japan-new-year")).toBe(true);
    expect(isClickTarget("/en/blog/some-post")).toBe(true);
    for (const bad of ["https://evil.example/", "//evil.example", "tools/x", "/a?b=1", "/" + "a".repeat(130), 5]) expect(isClickTarget(bad), String(bad)).toBe(false);
  });
});

describe("站內搜尋字紀錄（site-search）", () => {
  let file: string;
  const d = (day: number, h = 6) => Date.UTC(2026, 11, day, h);
  beforeEach(() => {
    file = path.join(os.tmpdir(), `site-searches-${process.pid}-${Math.random().toString(36).slice(2)}.json`);
    vi.stubEnv("SITE_SEARCHES_FILE", file);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    fs.rmSync(file, { force: true });
  });

  it("累計次數與沒結果；彙總依次數排序", () => {
    recordSearch("福岡 天氣", true, d(2));
    recordSearch("福岡 天氣", true, d(3));
    recordSearch("跨年 營業", false, d(2));
    recordSearch("跨年 營業", false, d(3));
    recordSearch("跨年 營業", true, d(3));
    const s = readSearchSummary("2026-12-01", "2026-12-31")!;
    expect(s.total).toBe(5);
    expect(s.top).toEqual([["跨年 營業", 3, 2], ["福岡 天氣", 2, 0]]);
    expect(s.misses).toEqual([["跨年 營業", 2]]);
  });
  it("日期範圍外的不算；一筆都沒有回 null", () => {
    expect(readSearchSummary("2026-12-01", "2026-12-31")).toBeNull();
    recordSearch("日本入境", true, d(2));
    expect(readSearchSummary("2026-12-10", "2026-12-31")).toBeNull();
  });
  it("點擊只累計在有搜尋紀錄的字底下；外部網址不收", () => {
    expect(recordSearchClick("日本入境", "/tools/japan-entry", d(2))).toBe(false);
    recordSearch("日本入境", true, d(2));
    expect(recordSearchClick("日本入境", "/tools/japan-entry", d(2))).toBe(true);
    expect(recordSearchClick("日本入境", "/tools/japan-entry", d(2))).toBe(true);
    expect(recordSearchClick("日本入境", "https://evil.example/", d(2))).toBe(false);
    expect(readSearchSummary("2026-12-01", "2026-12-31")!.clicks).toEqual([["日本入境 → /tools/japan-entry", 2]]);
  });
  it("不合格的字不寫檔；檔案裡沒有 IP 之類的欄位", () => {
    expect(recordSearch("me@example.com", true, d(2))).toBe(false);
    expect(fs.existsSync(file)).toBe(false);
    recordSearch("日本入境", true, d(2));
    expect(Object.keys(JSON.parse(fs.readFileSync(file, "utf8")))).toEqual(["days"]);
  });
  it("一天最多 MAX_TERMS_PER_DAY 個不同的字，超過的新字不收、舊字照樣累計", () => {
    const store = { days: { "2026-12-02": Object.fromEntries(Array.from({ length: MAX_TERMS_PER_DAY }, (_, i) => [`word${i}`, { n: 1, miss: 0 }])) } };
    fs.writeFileSync(file, JSON.stringify(store));
    expect(recordSearch("新的字", true, d(2))).toBe(false);
    expect(recordSearch("word0", true, d(2))).toBe(true);
  });
  it("只留近 90 天", () => {
    for (let i = 0; i < 95; i++) recordSearch("日本入境", true, Date.UTC(2026, 0, 1 + i, 6));
    expect(Object.keys(JSON.parse(fs.readFileSync(file, "utf8")).days)).toHaveLength(90);
  });
});

describe("原型污染", () => {
  it("搜 __proto__ 不會動到 Object.prototype", () => {
    const file = path.join(os.tmpdir(), `site-searches-proto-${process.pid}.json`);
    vi.stubEnv("SITE_SEARCHES_FILE", file);
    expect(recordSearch("__proto__", true)).toBe(false);
    expect(recordSearchClick("__proto__", "/tools/x")).toBe(false);
    expect(({} as { n?: number }).n).toBeUndefined();
    vi.unstubAllEnvs();
    fs.rmSync(file, { force: true });
  });
});
