import { describe, expect, it } from "vitest";
import { buildTopics, clusterVectors, medoid } from "./ask-topics";

// 手造的 2D 單位向量：x 軸附近＝主題 A，y 軸附近＝主題 B
const A1 = [1, 0];
const A2 = [0.95, 0.31];
const A3 = [0.9, 0.436];
const B1 = [0, 1];
const B2 = [0.2, 0.98];

describe("clusterVectors", () => {
  it("夠像的放同一群、不像的另開一群", () => {
    expect(clusterVectors([A1, B1, A2, B2])).toEqual([[0, 2], [1, 3]]);
  });
  it("空輸入回空、全部都不像就各自一群", () => {
    expect(clusterVectors([])).toEqual([]);
    expect(clusterVectors([A1, B1])).toEqual([[0], [1]]);
  });
});

describe("medoid / buildTopics", () => {
  it("medoid 是跟其他成員總相似度最高的", () => {
    expect(medoid([A1, A2, A3], [0, 1, 2])).toBe(1); // A2 在中間
    expect(medoid([A1], [0])).toBe(0);
  });
  it("主題依次數排序，標題用代表問題，miss 次數照算", () => {
    const items = [
      { q: "你會 Python 嗎", miss: false },
      { q: "蛋糕怎麼做", miss: true },
      { q: "Python 熟不熟", miss: false },
      { q: "有什麼 Python 經驗", miss: false },
      { q: "怎麼烤蛋糕", miss: true },
    ];
    const topics = buildTopics(items, [A1, B1, A2, A3, B2]);
    expect(topics.map((t) => [t.count, t.miss])).toEqual([[3, 0], [2, 2]]);
    expect(topics[0].label).toBe("Python 熟不熟"); // A2 是 A 群的 medoid
    expect(topics[0].others).toHaveLength(2);
  });
});
