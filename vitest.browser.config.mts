import { defineConfig } from "vitest/config";
import { playwright } from "@vitest/browser-playwright";
import path from "node:path";

// 元件／hook 測試：在真的 Chromium 裡跑（Vitest 瀏覽器模式，2026-11-30 新技術第三輪 C1）。
// 一般的單元測試（vitest.config.mts）是 node 環境、沒有 DOM；要 render、點、看焦點的才寫成 src/**/*.browser.test.tsx 放這裡。
// 瀏覽器用 Playwright 已經裝好的那份 Chromium（E2E 同一份），headless；不需要起網站。
// 跑：node node_modules/vitest/vitest.mjs run --config vitest.browser.config.mts（或 pnpm test:browser）
export default defineConfig({
  // tsconfig 的 jsx 是 preserve（交給 Next 轉），這裡沒有 Next，要 Vite 自己用新版 JSX runtime 轉
  oxc: { jsx: { runtime: "automatic" } },
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "./src"), "@scripts": path.resolve(import.meta.dirname, "./scripts") },
  },
  test: {
    include: ["src/**/*.browser.test.tsx"],
    browser: {
      enabled: true,
      provider: playwright(),
      headless: true,
      instances: [{ browser: "chromium" }],
    },
  },
});
