import remarkGfm from "remark-gfm";
import type { MDXRemoteProps } from "next-mdx-remote/rsc";

// 文章頁（app/blog/[slug]/page.tsx）編譯 MDX 的設定。mdx-compile.test.ts 拿同一份把每篇文章編譯一次，
// 所以這裡加外掛、改選項，測試會跟著用新設定檢查（2026-11-30 從 page.tsx 搬出來）。
// GFM：表格、刪除線、任務清單、自動連結、註腳（[^1]）
// 註腳區的標題（畫面上看不到、給螢幕閱讀器）跟「回到內文」連結的名稱預設是英文，中文頁換成中文（2026-12-01 改版）
export const mdxOptions = {
  mdxOptions: {
    remarkPlugins: [remarkGfm],
    remarkRehypeOptions: { footnoteLabel: "註腳", footnoteBackLabel: (i: number) => `回到內文註腳 ${i + 1}` },
  },
} satisfies MDXRemoteProps["options"];

/** 英文文章頁：註腳用 remark 預設的英文字樣 */
export const mdxOptionsEn = { mdxOptions: { remarkPlugins: [remarkGfm] } } satisfies MDXRemoteProps["options"];
