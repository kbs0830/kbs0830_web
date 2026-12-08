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
    // 排程更新資料用的 git worktree（scripts/*-update.ps1）、PR 檢查的 build（scripts/pr-check.ps1）：沒排除時全專案 lint 會掃進
    // 整份程式碼副本＋build 產物，2026-12-08 量到 42,710 個問題、開多執行緒時記憶體不足當掉（exit 134）
    ".data-updater/**",
    ".pr-check/**",
  ]),
  {
    // scripts/*.js 是直接用 `node scripts/xxx.js` 執行的 CommonJS Node 腳本，
    // 不是 src/ 底下的 TypeScript app 程式碼，require() 在這裡是正常寫法。
    files: ["scripts/**/*.js"],
    rules: {
      "@typescript-eslint/no-require-imports": "off",
    },
  },
  {
    // 型別感知 lint（2026-11-30，使用者：「88個問題趕快修」）：這 3 條要型別資訊才查得出來——
    // Promise 沒 await 也沒處理錯誤（失敗時是未處理的 rejection，畫面不會有任何提示）、把 async 函式傳給期待同步回呼的地方、
    // await 不是 Promise 的東西。projectService 讓 typescript-eslint 照 tsconfig.json 找每個檔案的專案。
    // 全專案 lint 11.7 → 約 24 秒；pre-commit 只 lint staged 的檔案，多幾秒。
    // 之後 typescript-eslint 正式支援 TS 7.1 時，projectService 可以改 { EXPERIMENTAL_backend: "tsgo" }，實測再快 17%（kbs-site details.md）
    //
    // no-unnecessary-type-assertion 這次用來清了 16 個多餘的 as，但「不常駐」：它的自動修正看的是當下的型別，
    // 沒跑過 next typegen 的 worktree 裡 typedRoutes 的 Route 會退化成 string，`as Route` 全被判成多餘、
    // pre-commit 的 eslint --fix 就會把必要的 `as Route` 刪掉（那邊的 tsc 也看不出來，到部署 build 才失敗）
    files: ["**/*.{ts,tsx,mts}"],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    rules: {
      "@typescript-eslint/no-floating-promises": "error",
      "@typescript-eslint/no-misused-promises": "error",
      "@typescript-eslint/await-thenable": "error",
    },
  },
]);

export default eslintConfig;
