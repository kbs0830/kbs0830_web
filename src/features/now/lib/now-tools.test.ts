import { describe, expect, it } from "vitest";
import { recentTools } from "./now-tools";

const e = (slug: string | undefined, date: string) => ({ sha: "x", date, scope: "網站", text: "t", ...(slug && { slug }) });

describe("recentTools", () => {
  const entries = [e("home", "2026-12-16"), e("japan-visited", "2026-12-15"), e("japan-stays", "2026-12-14"), e("japan-visited", "2026-12-10"), e("not-a-tool", "2026-12-09"), e(undefined, "2026-12-08")];
  it("只列對得到工具登記表的，同工具留最新一筆", () => {
    const r = recentTools(entries, false);
    expect(r.map((t) => [t.href, t.date])).toEqual([["/tools/japan-visited", "2026-12-15"], ["/tools/japan-stays", "2026-12-14"]]);
  });
  it("limit 生效", () => {
    expect(recentTools(entries, false, 1)).toHaveLength(1);
  });
  it("英文版名稱沒有漢字", () => {
    for (const t of recentTools(entries, true)) expect(t.name).not.toMatch(/[\u3400-\u9fff]/);
  });
});
