import { describe, expect, it } from "vitest";
import { KHH, altY, flightNo, indexFrame, isFrame, phaseOf, poseAt, round3, shownAt, toXZ, trailAt, VIEW_KM, type Frame } from "./radar-3d";
import { coastLines, gridSegments, khhRunway, otherRunways } from "./ground";

const frame = (rows: Frame["samples"]): Frame => ({ now: 1_000_000, delayMs: 0, samples: rows, info: { a1: { f: "CAL123", al: "CAL", an: "中華航空", ty: "A321", tn: "A321", rt: { fi: "CI123", o: { i: "KHH", n: "高雄" }, d: { i: "NRT", n: "成田" } } } }, online: true });

describe("座標", () => {
  it("原點是小港機場，北邊 z 是負的、東邊 x 是正的", () => {
    for (const v of toXZ(KHH.lat, KHH.lon)) expect(Math.abs(v)).toBeLessThan(0.1); // 原點本身也被當成 3 位小數，差不到 100 公尺
    const [x, z] = toXZ(KHH.lat + 0.1, KHH.lon + 0.1);
    expect(x).toBeGreaterThan(10);
    expect(z).toBeLessThan(-10);
  });
  it("座標一律當成小數 3 位（約 100 公尺）", () => {
    expect(round3(22.12345)).toBe(22.123);
    expect(toXZ(22.6001, 120.4004)).toEqual(toXZ(22.6, 120.4));
  });
  it("高度：地面、不明是 0；誇張倍率照乘", () => {
    expect(altY(0, 4)).toBe(0);
    expect(altY(null, 4)).toBe(0);
    expect(altY(10_000, 1)).toBeCloseTo(3.048, 3);
    expect(altY(10_000, 4)).toBeCloseTo(12.192, 3);
  });
});

describe("內插與外推", () => {
  const f = frame([
    { t: 0, ok: true, p: [["a1", 22.5, 120.3, 1000, 160, 90, 1500]] },
    { t: 10_000, ok: true, p: [["a1", 22.5, 120.4, 2000, 160, 90, 1500]] },
  ]);
  const idx = indexFrame(f);
  it("兩筆取樣中間：位置與高度都線性內插（爬升是連續的）", () => {
    const p = poseAt(idx.get("a1")!, 5_000)!;
    const [x0] = toXZ(22.5, 120.3);
    const [x1] = toXZ(22.5, 120.4);
    expect(p.x).toBeCloseTo((x0 + x1) / 2, 5);
    expect(p.alt).toBe(1500);
  });
  it("最後一筆之後用地速＋航向外推（往東），75 秒後當作飛走", () => {
    const last = toXZ(22.5, 120.4)[0];
    const p = poseAt(idx.get("a1")!, 20_000)!;
    expect(p.x).toBeGreaterThan(last);
    expect(p.alt).toBeGreaterThan(2000);
    expect(poseAt(idx.get("a1")!, 10_000 + 76_000)).toBeNull();
  });
  it("播放時間還沒輪到它就不畫", () => {
    expect(poseAt(idx.get("a1")!, -1)).toBeNull();
  });
  it("尾跡從舊到新，最後一點是現在的位置", () => {
    const pose = poseAt(idx.get("a1")!, 5_000)!;
    const tr = trailAt(idx.get("a1")!, 5_000, pose);
    expect(tr).toHaveLength(2);
    expect(tr.at(-1)!.x).toBe(pose.x);
  });
});

describe("飛行階段", () => {
  it("小港附近低空：爬升＝起飛、下降＝進場；遠處只分爬升／下降／平飛；高度 0 是地面", () => {
    expect(phaseOf(2000, 1800, 170, 8)).toBe("takeoff");
    expect(phaseOf(2500, -800, 150, 12)).toBe("approach");
    expect(phaseOf(20_000, 1200, 400, 80)).toBe("climb");
    expect(phaseOf(20_000, -1200, 400, 80)).toBe("descent");
    expect(phaseOf(35_000, 0, 480, 60)).toBe("cruise");
    expect(phaseOf(0, 0, 15, 1)).toBe("ground");
    expect(phaseOf(null, null, 10, 1)).toBe("ground");
  });
});

describe("畫面清單", () => {
  it("範圍外的不列、高的排前面、班號優先用旅客班號", () => {
    const f = frame([
      {
        t: 0,
        ok: true,
        p: [
          ["a1", 22.6, 120.35, 30_000, 450, 0, 0],
          ["b2", 22.55, 120.3, 3000, 160, 270, -700],
          ["far", 25.5, 122.5, 30_000, 450, 0, 0],
        ],
      },
    ]);
    const list = shownAt(indexFrame(f), f.info, 1000);
    expect(list.map((s) => s.id)).toEqual(["a1", "b2"]);
    expect(flightNo(list[0])).toBe("CI123");
    expect(flightNo(list[1])).toBe("無班號");
    expect(list[1].phase).toBe("approach");
  });
  it("API 回的形狀不對就不收", () => {
    expect(isFrame({})).toBe(false);
    expect(isFrame(frame([]))).toBe(true);
  });
});

describe("地面（隱私：只有方格與公開航空資料）", () => {
  it("方格是直線，不是同心圓；範圍固定在方框內", () => {
    for (const [a, b] of gridSegments()) expect(a[0] === b[0] || a[1] === b[1]).toBe(true);
    for (const line of coastLines()) for (const [x, z] of line) expect(Math.max(Math.abs(x), Math.abs(z))).toBeLessThanOrEqual(VIEW_KM * 1.02 + 1e-9);
  });
  it("小港跑道 09/27 是東西向、約 3.15 公里；附近有台南等機場", () => {
    const r = khhRunway();
    expect(Math.abs(r.dir[0])).toBeGreaterThan(0.99);
    expect(r.lengthKm).toBeCloseTo(3.15, 1);
    expect(otherRunways().some((x) => x.iata === "TNN")).toBe(true);
    expect(otherRunways().some((x) => x.id === "RCKH")).toBe(false);
  });
});
