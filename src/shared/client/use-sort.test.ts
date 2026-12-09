import { describe, expect, it } from "vitest";
import { compareBy, parseSort } from "@/shared/client/use-sort";

describe("compareBy", () => {
  const rows = [{ v: 3 }, { v: null }, { v: 1 }, { v: 2 }];
  it("遞增、遞減，沒有值的永遠排最後", () => {
    expect(rows.toSorted(compareBy((r) => r.v, "asc")).map((r) => r.v)).toEqual([1, 2, 3, null]);
    expect(rows.toSorted(compareBy((r) => r.v, "desc")).map((r) => r.v)).toEqual([3, 2, 1, null]);
  });
  it("字串用自然順序比較（HH:MM、含數字的名稱）", () => {
    const t = [{ s: "10:05" }, { s: "09:30" }, { s: "23:00" }];
    expect(t.toSorted(compareBy((r) => r.s, "asc")).map((r) => r.s)).toEqual(["09:30", "10:05", "23:00"]);
  });
  it("相同值保持原順序（穩定排序）", () => {
    const t = [{ k: "a", v: 1 }, { k: "b", v: 1 }, { k: "c", v: 1 }];
    expect(t.toSorted(compareBy((r) => r.v, "desc")).map((r) => r.k)).toEqual(["a", "b", "c"]);
  });
});

describe("parseSort", () => {
  const keys = ["time", "fare"] as const;
  it("合法的網址參數", () => expect(parseSort("fare.desc", keys)).toEqual({ key: "fare", dir: "desc" }));
  it("不合法的欄位或方向一律忽略（回 null，用預設）", () => {
    expect(parseSort("hack.asc", keys)).toBeNull();
    expect(parseSort("time.up", keys)).toBeNull();
    expect(parseSort(null, keys)).toBeNull();
  });
});
