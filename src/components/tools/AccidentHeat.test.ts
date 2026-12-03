import { describe, expect, it } from "vitest";
import { breakLabels, classBreaks, classOf, heatBins, pathBBox, rampFill, spotKind } from "./AccidentHeat";

describe("事故熱度格", () => {
  // 一個格子：[x, y, 各年事故 × 2, 各年 A1 × 2]
  const cells = [
    [0, 0, 3, 1, 1, 0],
    [2, 2, 2, 0, 0, 0],
    [6, 0, 5, 5, 0, 1],
    [100, 100, 0, 0, 0, 0],
  ];
  it("3×3 個原始格子併成一格、加總；0 的不回傳", () => {
    const b = heatBins(cells, 2, [0, 1], "all");
    expect(b).toHaveLength(2);
    expect(b.find((x) => x.bx === 0 && x.by === 0)?.v).toBe(3 + 1 + 2);
    expect(b.find((x) => x.bx === 1)?.v).toBe(10);
  });
  it("只看死亡事故、只看某一年", () => {
    expect(heatBins(cells, 2, [0, 1], "a1").map((x) => x.v).toSorted((a, b) => a - b)).toEqual([1, 1]);
    expect(heatBins(cells, 2, [1], "all").map((x) => x.v).toSorted((a, b) => a - b)).toEqual([1, 5]);
  });
  it("分級：上界遞增、最後一級是最大值；每個值都落在某一級", () => {
    const vals = Array.from({ length: 500 }, (_, i) => Math.round((i / 10) ** 2) + 1);
    const br = classBreaks(vals);
    expect(br.at(-1)).toBe(Math.max(...vals));
    for (let i = 1; i < br.length; i++) expect(br[i]).toBeGreaterThan(br[i - 1]);
    for (const v of vals) expect(classOf(v, br)).toBeLessThan(br.length);
    const labels = breakLabels(br);
    expect(labels[0].startsWith("1")).toBe(true);
    expect(labels).toHaveLength(br.length);
  });
  it("值都一樣：只有一級，不會出現重複的上界", () => {
    expect(classBreaks([4, 4, 4])).toEqual([4]);
    expect(breakLabels([4])).toEqual(["1–4"]);
    expect(classBreaks([])).toEqual([]);
  });
  it("顏色由淡到濃、外框、路口判斷", () => {
    expect(rampFill(0, 5)).toContain("18%");
    expect(rampFill(4, 5)).toContain("100%");
    expect(pathBBox("M110.1 -22.9L110.3 -22.8L110.2 -23Z")).toEqual([110.1, -23, 110.3, -22.8]);
    expect(spotKind("左營區博愛二路 / 裕誠路", false)).toBe("路口");
    expect(spotKind("高雄車站", false)).toBe("地點");
  });
});
