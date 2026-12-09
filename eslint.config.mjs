import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import fs from "node:fs";
import path from "node:path";

// 模組邊界（2026-12-09，docs/architecture.md「邊界規則」）：
//  - src/shared 不能 import 功能（src/features）或路由（src/app）
//  - 功能之間只能用對方 index.ts 列出的檔，而且要直接寫檔案路徑（@/features/x/lib/y）、不能 import index.ts 本身（barrel 會把
//    用不到的 client 元件拖進別的頁面）。允許清單照各功能的 index.ts 自動產生，index.ts 加一行＝公開一個檔
//  - 測試檔不受功能之間的限制（一致性測試要讀別的功能內部），但 shared 的測試一樣不能碰功能
//  - 不能用 ../../ 相對路徑跨出資料夾（會繞過上面的規則），自己的 index.ts 也不能 import
const FEATURES_DIR = path.join(import.meta.dirname, "src/features");
const features = fs.existsSync(FEATURES_DIR)
  ? fs.readdirSync(FEATURES_DIR, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)
  : [];
const publicFiles = (feature) => {
  const index = path.join(FEATURES_DIR, feature, "index.ts");
  if (!fs.existsSync(index)) return [];
  return [...fs.readFileSync(index, "utf8").matchAll(/(?:from|import)\s+"\.\/([^"]+)"/g)].map((m) => `@/features/${feature}/${m[1]}`);
};
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const PUBLIC = Object.fromEntries(features.map((f) => [f, publicFiles(f)]));
// 相對路徑往上兩層以上＝跨出自己的資料夾（Copilot 審查 2026-12-09：相對路徑能繞過上面的 @/ 規則）→ 一律改寫 @/。
// public/*.json 例外（不在 @/ 底下）；projects/lib/en/entries 例外（會被 Node 直接執行，不認別名，見 architecture.md §4）
const RELATIVE_UP = { regex: String.raw`^(\.\./){2,}(?!(\.\./)*public/)`, message: "不要用 ../../ 跨出資料夾，改寫 @/（docs/architecture.md 邊界規則）。" };
const boundaryBlocks = [
  {
    files: ["src/shared/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": ["error", {
        patterns: [
          { group: ["@/features", "@/features/**", "@/app/**"], message: "src/shared 不能 import 功能或路由（docs/architecture.md 邊界規則）：要共用就把東西搬進 shared，或改由呼叫端傳進來。" },
          { regex: String.raw`^(\.\./)+(features|app)(/|$)`, message: "src/shared 不能 import 功能或路由（相對路徑也一樣）。" },
          RELATIVE_UP,
        ],
      }],
    },
  },
  // 功能裡的測試檔：功能之間不限（一致性測試要讀別的功能內部），只擋相對路徑跨資料夾
  {
    files: ["src/features/**/*.test.{ts,tsx}"],
    rules: { "no-restricted-imports": ["error", { patterns: [RELATIVE_UP] }] },
  },
  ...features.map((self) => ({
    files: [`src/features/${self}/**/*.{ts,tsx}`],
    ignores: ["**/*.test.ts", "**/*.test.tsx", ...(self === "projects" ? ["src/features/projects/lib/en/entries/*.ts"] : [])],
    rules: {
      "no-restricted-imports": ["error", {
        patterns: [
          { group: ["@/app/**"], message: "功能不能 import 路由（src/app）。" },
          { regex: `^@/features/${esc(self)}(?:/index)?$`, message: "不要 import 自己的 index.ts（那是給別的功能看的清單），直接寫檔案路徑。" },
          RELATIVE_UP,
          // regex 而不是 group＋!：group 是 gitignore 語法，上層資料夾被排除後子路徑不能再用 ! 加回來
          ...features.filter((f) => f !== self).map((f) => ({
            regex: `^@/features/${esc(f)}(?:/(?!(?:${PUBLIC[f].map((p) => esc(p.slice(`@/features/${f}/`.length))).join("|") || "(?!)"})$).*)?$`,
            message: `只能用 ${f} 的 index.ts 列出的檔（直接寫檔案路徑、不要 import index.ts）。要公開新的東西：在 src/features/${f}/index.ts 加一行。`,
          })),
        ],
      }],
    },
  })),
];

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
  ...boundaryBlocks,
]);

export default eslintConfig;
