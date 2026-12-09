// @ts-check
// 主機硬體紀錄的門檻（2026-12-02）。只寫在這裡：scripts/lib/host-health.js 判斷告警、src/features/admin/lib/host-health.ts 決定後台顏色都讀這份。
// 改門檻要一起改 host-health.test.ts。
// 理由寫在每一行
const LIMITS = {
  // RAM：32 GB 裡用到 92%（剩不到 2.5 GB）Windows 就開始大量換頁、前門回應變慢。持續 10 分鐘才算（build 會瞬間衝高）。降到 88% 以下才恢復
  ramPct: 92, ramRecoverPct: 88, ramMinutes: 10,
  // 認可記憶體（commit）：到上限就會有程式配置失敗直接當掉（不是變慢）。12/02 量到 84%，90% 持續 10 分鐘就寄
  commitPct: 90, commitRecoverPct: 85, commitMinutes: 10,
  // C: 剩不到 30 GB：每次部署的 build 槽、npm／pnpm 快取、Windows 更新都在 C:，30 GB 大約是兩三次大更新的量。回到 35 GB 才恢復
  cFreeGB: 30, cFreeRecoverGB: 35,
  // GPU 83°C：RTX 3070 預設的溫度目標就是 83°C，超過開始降頻；持續 5 分鐘（打遊戲瞬間衝高不寄）。降到 78°C 以下才恢復
  gpuTempC: 83, gpuRecoverC: 78, gpuMinutes: 5,
  // CPU 滿載＋部署：CPU ≥ 95% 持續 30 分鐘、而且現在正在部署（data/deploying.lock）。11/29 部署 build 被搶 CPU 逾時、連續失敗 9 次就是這樣
  cpuPct: 95, cpuMinutes: 30,
};
// 後台顏色用的「偏高」：比告警門檻低一點，先變黃
const WARN = { cpuPct: 90, ramPct: 85, commitPct: 85, gpuTempC: 78, vramPct: 90, cFreeGB: 50, diskBusyPct: 90 };


module.exports = { LIMITS, WARN };
