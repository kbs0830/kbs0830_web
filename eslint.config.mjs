import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // deploy.ps1 輪流使用的兩個 build 槽（見 next.config.ts distDir）
    ".next-a/**",
    ".next-b/**",
    // Claude Code 桌面版的 session worktree（每個 session 一份完整副本，TODO C14）
    ".claude/worktrees/**",
    // 部署用的乾淨副本（git worktree，deploy.ps1 維護，TODO C13）
    ".live/**",
    // 3200 手動測試的 build（NEXT_DIST_DIR=.next-test、.next-test3…）：沒排除時 `eslint .` 會掃進去，
    // 別的 session 正在 build 時還會讀到寫一半被刪的 chunk 直接 ENOENT 中斷（2026-11-29）
    ".next-test*/**",
    "test-results/**",
    // 第三方壓縮過的 vendor 檔（ONNX Runtime），不是我們寫的
    "public/vendor/**",
  ]),
  {
    // scripts/*.js 是直接用 `node scripts/xxx.js` 執行的 CommonJS Node 腳本，
    // 不是 src/ 底下的 TypeScript app 程式碼，require() 在這裡是正常寫法。
    files: ["scripts/**/*.js"],
    rules: {
      "@typescript-eslint/no-require-imports": "off",
    },
  },
]);

export default eslintConfig;
