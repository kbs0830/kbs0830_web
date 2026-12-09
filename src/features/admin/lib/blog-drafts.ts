import "server-only";
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { logEvent, sql, tx } from "@/features/admin/lib/db";

// 站長後台 · 部落格專區（2026-11-28）：content/drafts/*.mdx 是 Claude 寫好、還沒上線的草稿（不進 git），
// 使用者在 /admin/blog 看全文、核准或退回；核准後 Claude 用 `node scripts/admin-db.js blog` 讀到，才搬進 content/blog/ 發布。
// 草稿目錄可用 BLOG_DRAFTS_DIR 換（單元測試用）。

export type ReviewStatus = "pending" | "approved" | "rejected";
export const REVIEW_STATUSES: readonly ReviewStatus[] = ["pending", "approved", "rejected"];

export type Draft = {
  slug: string;
  title: string;
  titleEn: string;
  description: string;
  tags: string[];
  /** 去掉 frontmatter 的內文 */
  body: string;
  /** 草稿檔最後修改時間（毫秒） */
  modifiedAt: number;
  status: ReviewStatus;
  note: string;
  reviewedAt: number | null;
};

const draftsDir = () => process.env.BLOG_DRAFTS_DIR || path.join(/* turbopackIgnore: true */ process.cwd(), "content", "drafts"); // 執行期讀的草稿，不是程式碼依賴（不加會跳 NFT over-trace 警告）
const postsDir = () => process.env.BLOG_POSTS_DIR || path.join(/* turbopackIgnore: true */ process.cwd(), "content", "blog");
const isDraftSlug = (s: string) => /^[a-z0-9][a-z0-9-]{0,100}$/.test(s);

// 已經發布、內容跟正式文章一樣（只差 date 那行，發布時會改成當天）的草稿不列出（2026-11-30，使用者：「blog後台沒有清空阿」「我都審核過了」）：
// 發布的 session 常常是複製過去、忘了把草稿移走，審過的 15 篇一直掛在這裡。內容不一樣的照樣列——那是「改已發布文章」的新版，要審
const withoutDate = (s: string) => s.replace(/\r\n/g, "\n").replace(/^date:.*$/m, "").trim();

// 英文版草稿（2026-12-01，待辦 A5）：檔名是「中文那篇的 slug」加 -en（例 tailwind-v4-bracket-var-en.mdx），而且中文原文已經發布；
// 核准後放 content/blog-en/<中文 slug>.mdx。不另外開資料夾或欄位：審批表用 slug 當 key，這樣後台、admin-db.js 都不用改流程
const postsEnDir = () => process.env.BLOG_POSTS_EN_DIR || path.join(/* turbopackIgnore: true */ process.cwd(), "content", "blog-en");
/** 這份草稿發布後會放在哪 */
export function publishedPath(slug: string): string {
  const zhSlug = slug.endsWith("-en") ? slug.slice(0, -3) : "";
  if (zhSlug && fs.existsSync(path.join(postsDir(), `${zhSlug}.mdx`))) return path.join(postsEnDir(), `${zhSlug}.mdx`);
  return path.join(postsDir(), `${slug}.mdx`);
}

function alreadyPublished(slug: string, draftText: string): boolean {
  const post = publishedPath(slug);
  return fs.existsSync(post) && withoutDate(fs.readFileSync(post, "utf8")) === withoutDate(draftText);
}

type ReviewRow = { slug: string; status: ReviewStatus; note: string; updated_at: number };

export function listDrafts(): Draft[] {
  const dir = draftsDir();
  if (!fs.existsSync(dir)) return [];
  const reviews = new Map((sql("SELECT slug, status, note, updated_at FROM blog_review").all() as ReviewRow[]).map((r) => [r.slug, r]));
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".mdx") && isDraftSlug(f.slice(0, -4)))
    .map((f) => ({ slug: f.slice(0, -4), file: path.join(dir, f), text: fs.readFileSync(path.join(dir, f), "utf8") }))
    .filter(({ slug, text }) => !alreadyPublished(slug, text))
    .map(({ slug, file, text }): Draft => {
      const { data, content } = matter(text);
      const r = reviews.get(slug);
      return {
        slug,
        title: String(data.title ?? slug),
        titleEn: String(data.titleEn ?? ""),
        description: String(data.description ?? ""),
        tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
        body: content.trim(),
        modifiedAt: fs.statSync(file).mtimeMs,
        status: r?.status ?? "pending",
        note: r?.note ?? "",
        reviewedAt: r?.updated_at ?? null,
      };
    })
    .toSorted((a, b) => b.modifiedAt - a.modifiedAt);
}

/** 存審批結果；草稿檔不存在回 null（不接受任意 slug） */
export function reviewDraft(slug: string, status: ReviewStatus, note: string, now = Date.now()): { status: ReviewStatus; note: string; updatedAt: number } | null {
  if (!isDraftSlug(slug) || !fs.existsSync(path.join(draftsDir(), `${slug}.mdx`))) return null;
  tx(() => {
    sql(
      "INSERT INTO blog_review (slug, status, note, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(slug) DO UPDATE SET status = excluded.status, note = excluded.note, updated_at = excluded.updated_at",
    ).run(slug, status, note.slice(0, 1000), now);
    logEvent("blog.review", `${slug} → ${status}${note.trim() ? `（${note.trim().slice(0, 60)}）` : ""}`, now);
  });
  return { status, note: note.slice(0, 1000), updatedAt: now };
}
