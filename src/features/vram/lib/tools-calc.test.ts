import { describe, expect, it } from "vitest";
import { DATA_CHECKED, GPU_SOURCES, MODEL_PRESETS, VRAM_TIERS, estimateVram, fitVerdict } from "@/features/vram/lib/vram";
import { POWER_RANGES, breakEvenMonths, clampField, powerCost } from "@/features/vram/lib/power-cost";
import { TW_TO_JP, toJapaneseKanji } from "@/features/kanji-jp/lib/kanji-jp";

describe("vram", () => {
  const llama8b = MODEL_PRESETS.find((m) => m.id === "llama3.1-8b")!;
  it("Llama 3.1 8B 的 KV cache：每個 token 128 KB，8K context ≈ 1 GB", () => {
    expect(estimateVram(llama8b, 16, 8192).kvCache).toBeCloseTo(1, 5);
  });
  it("FP16 權重 ≈ 參數量 × 2 bytes", () => {
    expect(estimateVram(llama8b, 16, 0).weights).toBeCloseTo((8e9 * 2) / 1024 ** 3, 5);
  });
  it("混合注意力：Qwen3.6 27B 只有 16 層全注意力，KV 是 64 層全注意力的 1/4", () => {
    const q = MODEL_PRESETS.find((m) => m.id === "qwen3.6-27b")!;
    // 2 × 16 層 × 4 KV head × 256 × 2 bytes ＝ 64 KB／token；8K context ＝ 0.5 GB
    expect(estimateVram(q, 16, 8192).kvCache).toBeCloseTo(0.5, 5);
  });
  it("滑動視窗：Gemma 3 12B 的 KV 在 context 超過 1024 後，只有 8 層全注意力繼續長", () => {
    const g = MODEL_PRESETS.find((m) => m.id === "gemma3-12b")!;
    const kv = (ctx: number) => estimateVram(g, 16, ctx).kvCache;
    // 每層每 token 2 × 8 head × 256 × 2 bytes ＝ 8 KB：（8 × ctx ＋ 40 × 1024）token-layer
    expect(kv(8192)).toBeCloseTo((8192 * (8 * 8192 + 40 * 1024)) / 1024 ** 3, 5);
    expect(kv(32768) - kv(16384)).toBeCloseTo((8192 * 8 * 16384) / 1024 ** 3, 5);
    // context 比視窗短時，滑動層跟全注意力層一樣大
    expect(kv(512)).toBeCloseTo((8192 * 48 * 512) / 1024 ** 3, 5);
  });
  it("每個模型都有出處（模型卡＋config.json）、參數量與架構是正數", () => {
    for (const m of MODEL_PRESETS) {
      expect(m.card, m.id).toMatch(/^https:\/\/huggingface\.co\/[\w.-]+\/[\w.-]+$/);
      expect(m.config, m.id).toMatch(/^https:\/\/huggingface\.co\/[\w.-]+\/[\w.-]+\/raw\/main\/config\.json$/);
      expect(m.paramsB).toBeGreaterThan(0);
      expect(m.layers).toBeGreaterThan(0);
      expect(m.fullLayers ?? m.layers).toBeLessThanOrEqual(m.layers);
      if (m.swa) expect((m.fullLayers ?? m.layers) + m.swa.layers).toBe(m.layers);
    }
  });
  it("顯存有 4 與 32 GB、由小到大；顯卡出處都是 NVIDIA 官網；有查證日", () => {
    const gbs = VRAM_TIERS.map((t) => t.gb);
    expect(gbs).toEqual([...gbs].toSorted((a, b) => a - b));
    expect(gbs).toContain(4);
    expect(gbs).toContain(32);
    for (const g of GPU_SOURCES) expect(g.url).toMatch(/^https:\/\/www\.nvidia\.com\//);
    expect(DATA_CHECKED).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
  it("判斷夠不夠", () => {
    expect(fitVerdict(6, 8)).toBe("fits");
    expect(fitVerdict(7.8, 8)).toBe("tight");
    expect(fitVerdict(10, 8)).toBe("offload");
    expect(fitVerdict(20, 8)).toBe("no");
  });
});

describe("power-cost", () => {
  it("100W 整天開、每度 3 元：一個月 72 度、216 元", () => {
    const r = powerCost(100, 24, 3)!;
    expect(r.kwhPerMonth).toBeCloseTo(72);
    expect(r.perMonth).toBeCloseTo(216);
    expect(r.perYear).toBeCloseTo(2592);
  });
  it("輸入不合理回 null", () => {
    expect(powerCost(0, 24, 3)).toBeNull();
  });
  it("回本月數", () => {
    expect(breakEvenMonths(0, 200, 300)).toBe(0);
    expect(breakEvenMonths(1000, 200, 300)).toBe(10);
    expect(breakEvenMonths(1000, 300, 300)).toBeNull();
  });
});

describe("power-cost 輸入夾範圍", () => {
  const h = POWER_RANGES.hours;
  it("每天 30 小時夾到 24 並標 high", () => {
    expect(clampField("30", h)).toEqual({ value: 24, note: "high" });
  });
  it("0、負號被濾掉後的值：0 夾到下限", () => {
    expect(clampField("0", h)).toEqual({ value: 1, note: "low" });
    expect(clampField("-5", h)).toEqual({ value: 5, note: null }); // 負號會被輸入框濾掉，不會變負數
  });
  it("空字串與非數字用預設值", () => {
    expect(clampField("", POWER_RANGES.watts)).toEqual({ value: 80, note: "empty" });
    expect(clampField("abc", POWER_RANGES.price)).toEqual({ value: 3.5, note: "empty" });
    expect(clampField("1.2.3", POWER_RANGES.price).value).toBe(3.5);
  });
  it("1e9 與極端大值夾到上限，結果有限且不為負", () => {
    expect(clampField("1000000000", POWER_RANGES.watts)).toEqual({ value: 10000, note: "high" });
    expect(clampField("1e9", POWER_RANGES.watts).value).toBe(19); // 輸入框只留數字與小數點，e 會被濾掉
    for (const raw of ["1000000000", "999999999999", "1e309", "9".repeat(400)]) {
      for (const key of Object.keys(POWER_RANGES) as (keyof typeof POWER_RANGES)[]) {
        const c = clampField(raw, POWER_RANGES[key]);
        expect(Number.isFinite(c.value)).toBe(true);
        expect(c.value).toBeGreaterThanOrEqual(0);
      }
      const r = powerCost(clampField(raw, POWER_RANGES.watts).value, clampField(raw, h).value, clampField(raw, POWER_RANGES.price).value)!;
      for (const v of Object.values(r)) expect(Number.isFinite(v) && v >= 0).toBe(true);
    }
  });
  it("範圍內的值不動", () => {
    expect(clampField("3.5", POWER_RANGES.price)).toEqual({ value: 3.5, note: null });
  });
});

describe("kanji-jp", () => {
  it("表格兩兩成對、沒有空白或重複對到自己", () => {
    for (const [tw, jp] of TW_TO_JP) {
      expect(tw).not.toBe(jp);
      expect(/\s/.test(tw + jp)).toBe(false);
    }
    expect(TW_TO_JP.size).toBeGreaterThan(200);
  });
  it("學習發展 → 学習発展，標出換掉的字", () => {
    const r = toJapaneseKanji("學習發展");
    expect(r.map((x) => x.jp).join("")).toBe("学習発展");
    expect(r.filter((x) => x.changed).map((x) => x.ch)).toEqual(["學", "發"]);
  });
  it("常見字抽查", () => {
    expect(toJapaneseKanji("國際機場").map((x) => x.jp).join("")).toBe("国際機場");
    expect(toJapaneseKanji("鐵道車站").map((x) => x.jp).join("")).toBe("鉄道車站");
    expect(toJapaneseKanji("說明").map((x) => x.jp).join("")).toBe("説明");
  });
});
