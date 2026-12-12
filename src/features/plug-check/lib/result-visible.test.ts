import { describe, expect, it } from "vitest";
import { resultOutOfView } from "@/features/plug-check/lib/result-visible";

describe("resultOutOfView", () => {
  it("完整在畫面內：不用捲", () => expect(resultOutOfView({ top: 120, bottom: 400 }, 844)).toBe(false));
  it("在畫面上方外：要捲", () => expect(resultOutOfView({ top: -200, bottom: 80 }, 844)).toBe(true));
  it("被固定導覽列蓋住：要捲", () => expect(resultOutOfView({ top: 40, bottom: 300 }, 844)).toBe(true));
  it("底部超出畫面：要捲", () => expect(resultOutOfView({ top: 600, bottom: 900 }, 844)).toBe(true));
});
