import remarkGfm from "remark-gfm";
import type { MDXRemoteProps } from "next-mdx-remote/rsc";

// 文章頁（app/blog/[slug]/page.tsx）編譯 MDX 的設定。mdx-compile.test.ts 拿同一份把每篇文章編譯一次，
// 所以這裡加外掛、改選項，測試會跟著用新設定檢查（2026-11-30 從 page.tsx 搬出來）。
// GFM：表格、刪除線、任務清單、自動連結
export const mdxOptions = { mdxOptions: { remarkPlugins: [remarkGfm] } } satisfies MDXRemoteProps["options"];
