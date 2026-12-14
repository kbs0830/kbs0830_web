import { describe, expect, it } from "vitest";
import { buildTopics, clusterVectors, isGarbled, medoid } from "./ask-topics";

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

describe("isGarbled（亂碼提問不進主題分群）", () => {
  it("正常的中日英提問、emoji、換行都不算亂碼", () => {
    for (const q of [
      "你現在在讀哪間學校？",
      "福岡住哪一區比較方便",
      "日本語は話せますか？",
      "ポートフォリオのおすすめ作品は？",
      "What projects have you built with YOLO?",
      "Do you speak Japanese? 🇯🇵",
      "履歷\n可以下載嗎",
      "N5",
      "",
    ]) expect(isGarbled(q), q).toBe(false);
  });
  it("有替換字元 U+FFFD 就算亂碼（ask-log 真的出現過的樣子）", () => {
    expect(isGarbled("�A�n�A�@�y�ܤ��гo�Ӻ���")).toBe(true);
    expect(isGarbled("������������i���h�H")).toBe(true);
    expect(isGarbled("你好\uFFFD")).toBe(true);
  });
  it("控制字元／私用區佔三成以上算亂碼，零星一個不算", () => {
    expect(isGarbled("\u0001\u0002\u0003ab")).toBe(true);
    expect(isGarbled("\uE000\uE001\uE002\uE003學校")).toBe(true);
    expect(isGarbled("請問學校在哪裡\u0007嗎？")).toBe(false);
  });
});
