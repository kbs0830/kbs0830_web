import { describe, expect, it } from "vitest";
import { evidenceCounts } from "./home-evidence";
import { agoText } from "@/shared/format";
import { listedProjects } from "@/features/projects/lib/projects";
import { toolCardCount } from "@/features/tool-catalog/lib/tool-cards";
import { TOOL_JA } from "@/shared/registry/tool-ja";
import { getAllPosts } from "@/features/blog/lib/blog";

describe("首頁證據列", () => {
  it("agoText：分鐘／小時／天，三種語言", () => {
    expect(agoText(20_000, "zh-Hant")).toBe("剛剛");
    expect(agoText(12 * 60_000, "zh-Hant")).toBe("12 分鐘前");
    expect(agoText(3 * 3600_000 + 5, "zh-Hant")).toBe("3 小時前");
    expect(agoText(2 * 86400_000, "zh-Hant")).toBe("2 天前");
    expect(agoText(12 * 60_000, "en")).toBe("12 min ago");
    expect(agoText(5 * 3600_000, "ja")).toBe("5 時間前");
    expect(agoText(-5000, "en"), "時鐘偏差造成負數也不會出現「-1 分鐘」").toBe("just now");
  });

  it("evidenceCounts：數字跟各語言總覽實際列出的一樣，日文沒有文章", () => {
    const zh = evidenceCounts("zh-Hant");
    expect(zh.map((c) => c.n)).toEqual([listedProjects.length, toolCardCount(), getAllPosts().length]);
    expect(zh.map((c) => c.href)).toEqual(["/projects", "/tools", "/blog"]);
    const ja = evidenceCounts("ja");
    expect(ja).toHaveLength(2);
    expect(ja[1].n).toBe(TOOL_JA.length);
    expect(ja[0].href).toBe("/en/projects");
    const en = evidenceCounts("en");
    expect(en[1].n).toBeGreaterThan(0);
    expect(en[1].n).toBe(toolCardCount("en"));
    expect(en[1].n).toBeLessThanOrEqual(toolCardCount());
    expect(en.every((c) => c.href.startsWith("/en/"))).toBe(true);
  });
});
