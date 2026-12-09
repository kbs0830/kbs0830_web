// MDX 原文 → 搜尋用的純文字。以前這支還有瀏覽器端的全文搜尋（searchPosts、/blog/search-index.json，TODO A6，2026-11-21）；
// 2026-12-10 改成伺服器端 SQLite FTS5（features/site-search），索引在伺服器建，這裡只剩「拿掉 Markdown 標記」這一個函式。

/** MDX 原文 → 搜尋用的純文字 */
export function plainText(md: string): string {
  return md
    .replace(/```[^\n]*\n?/g, " ") // 程式碼區塊的 ``` 那行（內容留著）
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/^\s*(?:[-*]|\d+\.|>)\s+/gm, "")
    .replace(/\s+/g, " ")
    .trim();
}
