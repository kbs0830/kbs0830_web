// blog 的公開 API：別的功能只能用這裡列出的檔（eslint no-restricted-imports 照這份自動產生允許清單）。
// 用的時候直接 import 檔案路徑（例：`@/features/blog/lib/x`），**不要 import 這支 index.ts**——
// barrel 會把用不到的 client 元件一起拖進別的頁面（docs/architecture.md「邊界規則」）。
// 這份由 scripts/refactor/move-features.mjs --index 照目前的跨功能 import 重新產生；要公開新的東西就加一行再 import。

export { getAllPosts, getAllTags, getPostBySlug, getPostsByTagSlug, readingMinutes, type BlogPost } from "./lib/blog"; // ← admin、ai、developers、home、now、ops、projects、seo、stats
export { getAllPostsEn, getPostEnBySlug, topicLabelEn } from "./lib/blog-en"; // ← home、now、ops、projects、seo
export { BLOG_TOPICS } from "./lib/blog-topics"; // ← admin
export { plainText } from "./lib/plain-text"; // ← site-search
export { RelatedPostsForTool } from "./components/RelatedLinks"; // ← 各工具頁（ToolNote 收合區的相關記事）
