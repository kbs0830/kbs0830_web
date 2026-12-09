import { describe, expect, it } from "vitest";
import { countdownText } from "./countdown";

describe("countdownText", () => {
  it("一小時內寫成「N 分 N 秒」", () => {
    expect(countdownText(954)).toBe("15 分 54 秒");
    expect(countdownText(59)).toBe("0 分 59 秒");
    expect(countdownText(3599)).toBe("59 分 59 秒");
  });
  it("一小時以上維持原本寫法", () => {
    expect(countdownText(3600 + 5 * 60)).toMatch(/1.*小時.*5.*分/);
  });
  it("英文", () => {
    expect(countdownText(954, "en")).toBe("15 min 54 sec");
    expect(countdownText(3900, "en")).toBe("1 hour 5 minutes");
  });
});
