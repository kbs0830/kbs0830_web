// oxlint 啟動器（2026-12-02）：`pnpm lint:ox` 和 pre-commit（lint-staged）都走這支。
// 為什麼不直接呼叫 node_modules/.bin/oxlint：
//  1. session worktree 沒有自己的 node_modules（往上層找正式站那份），.bin 不在 PATH 上
//  2. 型別感知規則要 tsgolint 執行檔，oxlint 只會在「目前資料夾」的 node_modules 找；
//     這裡往上找到套件之後，把平台對應的執行檔路徑塞進 OXLINT_TSGOLINT_PATH
//     （win32-x64、win32-arm64（A14）、linux 都是 @oxlint-tsgolint/<平台>-<架構>，不寫死哪一台）
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

function findRoot() {
  let dir = process.cwd();
  for (;;) {
    if (fs.existsSync(path.join(dir, "node_modules", "oxlint", "package.json"))) return dir;
    const up = path.dirname(dir);
    if (up === dir) return null;
    dir = up;
  }
}

const root = findRoot();
if (!root) {
  console.error("找不到 node_modules/oxlint：先 pnpm install（正式站由 deploy.ps1 安裝）");
  process.exit(2);
}

const env = { ...process.env };
if (!env.OXLINT_TSGOLINT_PATH) {
  try {
    const pkgDir = fs.realpathSync(path.join(root, "node_modules", "oxlint-tsgolint"));
    const platformPkg = require.resolve(`@oxlint-tsgolint/${process.platform}-${process.arch}/package.json`, { paths: [pkgDir] });
    env.OXLINT_TSGOLINT_PATH = path.join(path.dirname(platformPkg), process.platform === "win32" ? "tsgolint.exe" : "tsgolint");
  } catch {
    console.error(`找不到 tsgolint 平台套件（${process.platform}-${process.arch}），型別感知規則可能沒跑；試試重新 pnpm install`);
  }
}

const bin = path.join(root, "node_modules", "oxlint", "bin", "oxlint");
const r = spawnSync(process.execPath, [bin, ...process.argv.slice(2)], { stdio: "inherit", env });
process.exit(r.status ?? 1);
