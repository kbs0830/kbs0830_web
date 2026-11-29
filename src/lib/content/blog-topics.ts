// 部落格主題（文章 frontmatter 的 tags 只能用這幾個，blog-topics.test.ts 會擋）。
//
// 2026-11-29 健檢（使用者同意）：原本 36 篇文章有 45 個 tag、其中 25 個只用過一次（Windows／Git／CI／Linux…各自一個），
// 「依主題」那排點開是一長串，等於沒有分類。業界一般 8～12 類，收成下面 11 個；細的技術名詞寫在標題跟描述裡就好。
// 新文章挑 1～3 個最貼切的；真的都不合再來這裡加一類（同時想想是不是能併進現有的）。
// 順序＝「依主題」列表沒有篇數時的排序參考；網址片段照 blog.ts 的 tagSlug()（Next.js → next-js、隱私 → privacy）
export const BLOG_TOPICS = [
  "Next.js",
  "DevOps",
  "AI",
  "Debugging",
  "Performance",
  "Data",
  "Radar",
  "CSS",
  "Security",
  "隱私",
  "Accessibility",
] as const;

export type BlogTopic = (typeof BLOG_TOPICS)[number];

/**
 * 舊 tag 的網址片段 → 併進去的主題片段（next.config.ts 的 redirects 用，/blog/tags/windows → /blog/tags/devops）。
 * tag 頁是 noindex、不在 sitemap，但別人可能連過、瀏覽器歷史也有，不要變 404
 */
export const LEGACY_TAG_REDIRECTS: Record<string, string> = {
  windows: "devops",
  git: "devops",
  ci: "devops",
  linux: "devops",
  monitoring: "devops",
  observability: "devops",
  backup: "devops",
  cloudflare: "devops",
  "node-js": "devops",
  ollama: "ai",
  onnx: "ai",
  gpu: "ai",
  webassembly: "ai",
  api: "ai",
  testing: "debugging",
  typescript: "next-js",
  caching: "performance",
  "service-worker": "performance",
  pwa: "performance",
  sqlite: "data",
  search: "data",
  seo: "data",
  math: "data",
  maps: "data",
  tools: "data",
  "ads-b": "radar",
  "raspberry-pi": "radar",
  sdr: "radar",
  obs: "radar",
  tailwind: "css",
  typography: "css",
  animation: "css",
  canvas: "css",
  wcag: "accessibility",
  lighthouse: "accessibility",
};
