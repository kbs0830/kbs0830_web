import { defineConfig, devices } from "@playwright/test";

// 對已經在跑的站測（2026-11-30）：設 E2E_BASE_URL 就直接打那個網址，不另外起 next dev、不重試。
// 部署後的 320px 檢查（scripts/overflow-check.ps1）用它對正式站本機 3000 跑。UA 尾巴加 kbs0830-：
// 回應時間統計（scripts/lib/response-times.js）略過自己人工具；直接打 3000 沒有 cf-ipcountry，訪客統計、Web Vitals、上線人數本來就不算
const external = process.env.E2E_BASE_URL;
const chrome = devices["Desktop Chrome"];
const OWN_UA = `${chrome.userAgent} kbs0830-e2e`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  // 全部測試共用同一個 next dev server，worker 開太多（預設 = CPU 核心數）只會互搶
  // dev 的即時編譯，加上 React Compiler 後更明顯，計時類測試（Konami 彩蛋自動消失、
  // 換頁）會開始隨機失敗。3 個在這台機器上實測穩定。
  workers: 3,
  retries: process.env.CI && !external ? 1 : 0,
  reporter: "list",
  use: {
    baseURL: external ?? "http://localhost:3100",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      // 瀏覽器層也換（--user-agent）：頁面離開時的 sendBeacon（Web Vitals、上線人數）不吃 context 的 userAgent，實測一輪 400 行照樣寫進 server.log
      use: external ? { ...chrome, userAgent: OWN_UA, launchOptions: { args: [`--user-agent=${OWN_UA}`] } } : { ...chrome },
    },
  ],
  webServer: external
    ? undefined
    : {
        command: "node node_modules/next/dist/bin/next dev -p 3100",
        url: "http://localhost:3100",
        reuseExistingServer: !process.env.CI,
        timeout: 60_000,
      },
});
