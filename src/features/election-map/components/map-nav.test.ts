import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { CountyGeo } from "@/features/election-map/lib/types";
import { mapOrder, neighbor, type NavDir } from "@/shared/client/map-nav";

const geo = JSON.parse(readFileSync(path.join(process.cwd(), "public", "election", "geo-county.json"), "utf8")) as CountyGeo;
const units = Object.entries(geo.county).map(([k, g]) => ({ k, a: g.a }));

describe("地圖的鍵盤導覽", () => {
  it("北→南排序：基隆、台北在前，屏東在後", () => {
    const o = mapOrder(units).map((u) => u.k);
    const at = (k: string) => o.indexOf(k);
    expect(at("台北市")).toBeLessThan(at("台中市"));
    expect(at("基隆市")).toBeLessThan(at("高雄市"));
    expect(at("台中市")).toBeLessThan(at("屏東縣"));
    expect(o).toHaveLength(units.length);
  });

  it("方向鍵往該方向找最近的：台中往下（南）是彰化或南投，不會跳到北邊", () => {
    const o = mapOrder(units);
    const y = (k: string) => geo.county[k].a[1];
    const down = neighbor(o, "台中市", "down")!;
    expect(y(down)).toBeGreaterThan(y("台中市"));
    const up = neighbor(o, "高雄市", "up")!;
    expect(y(up)).toBeLessThan(y("高雄市"));
  });

  it("每個縣市都走得到：從最北邊開始只用四個方向鍵，走得到全部（廣度優先搜尋）", () => {
    const o = mapOrder(units);
    const seen = new Set<string>([o[0].k]);
    const queue = [o[0].k];
    while (queue.length) {
      const cur = queue.shift()!;
      for (const d of ["up", "down", "left", "right"] as NavDir[]) {
        const n = neighbor(o, cur, d);
        if (n && !seen.has(n)) {
          seen.add(n);
          queue.push(n);
        }
      }
    }
    expect([...seen].toSorted()).toEqual(o.map((u) => u.k).toSorted());
  });

  it("不存在的起點回到第一個；空清單回 null", () => {
    expect(neighbor(mapOrder(units), "不存在", "down")).toBe(mapOrder(units)[0].k);
    expect(neighbor([], "x", "up")).toBeNull();
  });
});
