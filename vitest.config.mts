import { defineConfig } from "vitest/config";
import path from "node:path";
import { fileURLToPath } from "node:url";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "scripts/**/*.test.ts"],
  },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
      // src 引用 scripts/lib 的 CommonJS 共用模組（tw-time、radar…）：取代 ../../../scripts/lib/x.js（2026-12-09 模組化）
      "@scripts": path.resolve(import.meta.dirname, "./scripts"),
      // Next 內建處理 server-only（不用裝套件）；vitest 不是 Next，指到 Next 附的空模組
      // 用 import.meta.resolve 找 next：git worktree（.claude/worktrees、.live）沒有自己的 node_modules，會往上層找到正式站那份
      "server-only": path.join(path.dirname(fileURLToPath(import.meta.resolve("next/package.json"))), "dist/compiled/server-only/empty.js"),
    },
  },
});
