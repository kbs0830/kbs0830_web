import { describe, expect, it } from "vitest";
import { codeAt, PREFECTURES, prefecture, TILE_COLS, TILE_CORNER, TILE_ROWS } from "./prefectures";
import geo from "./geo-pref.json";

describe("日本 47 都道府縣", () => {
  it("代碼 01～47 連續、名稱不重複", () => {
    expect(PREFECTURES.map((p) => p.code)).toEqual(Array.from({ length: 47 }, (_, i) => codeAt(i)));
    expect(new Set(PREFECTURES.map((p) => p.zh)).size).toBe(47);
    expect(prefecture("40").zh).toBe("福岡縣");
    expect(prefecture("13").ja).toBe("東京都");
    expect(() => prefecture("48")).toThrow();
  });

  it("方塊地圖：每格不重疊、在範圍內、不放進左上角的摘要區；格子裡的短名 1～2 字", () => {
    const seen = new Set<string>();
    for (const p of PREFECTURES) {
      const [c, r] = p.tile;
      expect(c).toBeGreaterThanOrEqual(0);
      expect(c).toBeLessThan(TILE_COLS);
      expect(r).toBeLessThan(TILE_ROWS);
      expect(c < TILE_CORNER.cols && r < TILE_CORNER.rows, `${p.zh} 在摘要區裡`).toBe(false);
      expect([...p.short].length, p.zh).toBeLessThanOrEqual(2);
      const key = `${c},${r}`;
      expect(seen.has(key), `${p.zh} 跟別的縣重疊`).toBe(false);
      seen.add(key);
    }
  });

  it("底圖 geo-pref.json：47 個縣都有 path 與代表點，代表點在 viewBox 裡", () => {
    const [, , w, h] = geo.vb;
    for (const p of PREFECTURES) {
      const g = geo.p[p.code as keyof typeof geo.p];
      expect(g.d.startsWith("M"), p.zh).toBe(true);
      expect(g.a[0]).toBeGreaterThan(0);
      expect(g.a[0]).toBeLessThan(w);
      expect(g.a[1]).toBeGreaterThan(0);
      expect(g.a[1]).toBeLessThan(h);
    }
    // 北海道在最北（y 最小、沖繩搬到左上小圖框除外），鹿兒島在九州最南
    const y = (c: string) => geo.p[c as keyof typeof geo.p].a[1];
    expect(y("01")).toBeLessThan(y("02"));
    expect(y("46")).toBeGreaterThan(y("40"));
  });
});
