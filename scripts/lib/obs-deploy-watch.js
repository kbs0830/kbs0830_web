// obs-watch 的「部署／前門重啟偵測」（2026-12-02）。純邏輯，方便單元測試；CommonJS，不要改成 ESM。
// 為什麼：部署重啟前門只停約 6 秒，obs-watch 每 10 秒探一次會整個漏掉，OBS 的瀏覽器來源剛好在那幾秒載入就卡在
// Cloudflare 502 頁（2026-12-02 06:12 實例，卡了將近一小時）。所以不靠「探到錯誤」，改成：
// 部署開始（data/deploying.lock）或前門 pid 變了（data/frontdoor-code.json）就記一筆待刷新，部署結束、網站回 200 後刷新一次。
"use strict";
const fs = require("node:fs");
const path = require("node:path");

const LOCK_STALE_MS = 30 * 60_000; // 跟 deploy-lock.mjs 同一套：超過 30 分鐘的鎖當成上次部署當掉留下的

/** 部署鎖在不在（data/deploying.lock，deploy.ps1 開始時寫、結束刪） */
function isDeploying(dataDir, now = Date.now()) {
  try {
    return now - fs.statSync(path.join(dataDir, "deploying.lock")).mtimeMs < LOCK_STALE_MS;
  } catch {
    return false;
  }
}

/** 目前前門的 pid（data/frontdoor-code.json），讀不到回 null */
function readFrontdoorPid(dataDir) {
  try {
    const pid = JSON.parse(fs.readFileSync(path.join(dataDir, "frontdoor-code.json"), "utf8")).pid;
    return Number.isInteger(pid) ? pid : null;
  } catch {
    return null; // 重啟中檔案可能暫時不在或寫到一半：當成沒資料，不要當成 pid 變了
  }
}

/**
 * 狀態機：每輪呼叫 observe({ deploying, pid })。
 * 回傳 { pending, reason }：pending 為 true 表示「部署已結束（或前門重啟過）、該刷新 OBS 一次」。
 * 刷新成功後呼叫 done()；失敗就不呼叫，下一輪還會回 pending（重試）。
 */
function createDeployTracker() {
  let lastPid = null;
  let wanted = null; // 待刷新的原因
  return {
    observe({ deploying, pid }) {
      if (pid != null) {
        if (lastPid != null && pid !== lastPid) wanted = `前門重啟（pid ${lastPid} → ${pid}）`;
        lastPid = pid;
      }
      if (deploying) wanted = wanted && wanted.startsWith("前門") ? wanted : "部署";
      // 部署還沒結束就先不刷：重啟那幾秒刷了也是錯誤頁
      return { pending: !!wanted && !deploying, busy: deploying, reason: wanted };
    },
    done() {
      wanted = null;
    },
  };
}

module.exports = { isDeploying, readFrontdoorPid, createDeployTracker, LOCK_STALE_MS };
