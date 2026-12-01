// 正式站的部署鎖：打正式站的檢查腳本（手機、桌機都一樣）看到正在部署就先等。
// 原本只寫在 android.mjs（2026-12-01 加的），桌機版也要用，這裡放一份；android.mjs 那份等手機腳本換成引用 lib 時改成從這裡 export。
import fs from "node:fs";
import path from "node:path";

/**
 * 正式站的部署鎖（deploy.ps1 開始時寫 data/deploying.lock、結束刪掉）。部署最後會重啟 Next.js 幾秒，這時打到的頁面是錯誤頁
 * （2026-12-01 全站掃描：別的 session 幾分鐘內部署三次，/ask 剛好在重啟那幾秒，拍到「少々お待ちください」、console 錯誤 9）。
 * 鎖在正式站資料夾：從這支檔案往上找，第一個 .git 是「資料夾」的那層（worktree 的 .git 是檔案）
 */
function deployLockFile() {
  for (let dir = import.meta.dirname; dir !== path.dirname(dir); dir = path.dirname(dir)) {
    const git = path.join(dir, ".git");
    if (fs.existsSync(git) && fs.statSync(git).isDirectory()) return path.join(dir, "data", "deploying.lock");
  }
  return null;
}

/** 現在正在部署嗎（超過 30 分鐘的鎖當成上次部署當掉留下的，跟 test-server.js 同一套） */
export function deploying() {
  const lock = deployLockFile();
  return !!lock && fs.existsSync(lock) && Date.now() - fs.statSync(lock).mtimeMs < 30 * 60_000;
}

/** 正在部署就等它做完（最多 15 分鐘），回傳有沒有等。只對正式站有意義：打桌機測試站時呼叫端不要用 */
export async function waitForDeploy() {
  if (!deploying()) return false;
  process.stdout.write("（正式站正在部署，等部署做完再繼續…）");
  for (let i = 0; i < 180 && deploying(); i++) await new Promise((r) => setTimeout(r, 5000));
  await new Promise((r) => setTimeout(r, 3000)); // 重啟完讓 server 先暖一下
  console.log(" 好了");
  return true;
}
