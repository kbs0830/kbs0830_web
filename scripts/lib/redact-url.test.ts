import { describe, expect, it } from "vitest";
import { redactUrl } from "./redact-url.js";

describe("redactUrl", () => {
  it("遮掉 k，其他參數與路徑不動", () => {
    expect(redactUrl("/radar/live?k=SECRET123")).toBe("/radar/live?k=***");
    expect(redactUrl("/radar/live?a=1&k=SECRET&b=2")).toBe("/radar/live?a=1&k=***&b=2");
    expect(redactUrl("/blog?key=1&ref=x")).toBe("/blog?key=1&ref=x");
    expect(redactUrl(undefined)).toBe("");
  });
});
