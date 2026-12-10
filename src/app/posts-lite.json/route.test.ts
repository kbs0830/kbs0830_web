import { brotliCompressSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { isPostsLite, matchPostsLite, POSTS_LITE_SUMMARY, type PostsLite } from "@/shared/site/posts-lite";
import { GET } from "./route";

// /posts-lite.json：文章搜尋的即時層。驗形狀、英文那組看得到的字沒有漢字（英文頁的 Ctrl+K 會直接顯示）、大小沒有長回去。
describe("GET /posts-lite.json", () => {
  it("形狀：中文、英文文章都有，網址、日期格式對，摘要只留前 80 字", async () => {
    const body = (await GET().json()) as PostsLite;
    expect(isPostsLite(body)).toBe(true);
    expect(body.zh.length).toBeGreaterThanOrEqual(100);
    expect(body.en.length).toBeGreaterThanOrEqual(5);
    expect(body.zh.every((p) => p.h.startsWith("/blog/") && /^\d{4}-\d{2}-\d{2}$/.test(p.d) && p.t)).toBe(true);
    expect(body.en.every((p) => p.h.startsWith("/en/blog/") && /^\d{4}-\d{2}-\d{2}$/.test(p.d) && p.t)).toBe(true);
    // k＝標籤＋系列＋摘要前 80 字：再怎麼長也不會超過「標籤幾十字＋80」太多
    expect(Math.max(...body.zh.map((p) => Array.from(p.k).length))).toBeLessThan(POSTS_LITE_SUMMARY + 120);
  });

  it("英文那組的標題沒有漢字（英文頁看得到的地方不能有漢字）", async () => {
    const body = (await GET().json()) as PostsLite;
    expect(body.en.filter((p) => /\p{Script=Han}/u.test(p.t)).map((p) => p.h)).toEqual([]);
  });

  it("壓縮後 ≤ 30 KB（以前的全文索引 br 277 KB；這份是每個要搜尋的人都會下載的）", async () => {
    const raw = await GET().text();
    expect(brotliCompressSync(raw).length).toBeLessThanOrEqual(30_000);
  });

  it("真實資料：常見的字即時層就找得到", async () => {
    const body = (await GET().json()) as PostsLite;
    expect(matchPostsLite(body.zh, "航班", 10).length).toBeGreaterThan(0);
    expect(matchPostsLite(body.zh, "Next.js", 10).length).toBeGreaterThan(0);
    expect(matchPostsLite(body.en, "tailwind", 10).map((p) => p.h)).toContain("/en/blog/tailwind-v4-bracket-var");
  });
});
