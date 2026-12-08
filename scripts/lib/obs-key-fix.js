// obs-watch 的「直播金鑰檢查／補回」（2026-12-08）。純邏輯，方便單元測試；CommonJS，不要改成 ESM。
// 為什麼：OBS 瀏覽器來源網址要帶 ?k=<RADAR_LIVE_KEY> 才是即時版，沒帶是延遲 5 分鐘的公開版。
// 12/03 開 XMP 重開機後 OBS 沒存到場景設定、網址的 k= 掉了，直播默默變成延遲版（總機手動補回）。
// 安全：金鑰絕對不進 log、信、data/ 檔——這裡所有回傳值與狀態只用代碼（ok／missing／wrong…），網址只給遮過的版本（redactUrl）。
"use strict";

const fs = require("node:fs");
const path = require("node:path");

/** 直播頁的路徑 */
const LIVE_PATH = "/radar/live";

/**
 * 網址目前的狀態。
 * - "other"：不是 /radar/live（不是這支腳本管的來源，不動）
 * - "missing"：沒有 k=（或 k= 是空的）
 * - "wrong"：k= 跟 RADAR_LIVE_KEY 不一致
 * - "ok"：k= 正確
 * @param {unknown} rawUrl @param {string} key RADAR_LIVE_KEY（空字串＝本機沒設金鑰）
 * @returns {"other" | "missing" | "wrong" | "ok" | "nokey"}
 */
function classifyUrl(rawUrl, key) {
  let u;
  try {
    u = new URL(String(rawUrl ?? ""));
  } catch {
    return "other";
  }
  if (u.pathname.replace(/\/+$/, "") !== LIVE_PATH) return "other";
  if (!key) return "nokey"; // 沒有金鑰可比對，也沒東西可補
  const k = u.searchParams.get("k");
  if (!k) return "missing";
  return k === key ? "ok" : "wrong";
}

/**
 * 把網址的 k= 換成正確金鑰，其他參數與編碼原樣保留（obs、obsin、audio 等），#hash 保留。
 * @param {string} rawUrl @param {string} key
 */
function withKey(rawUrl, key) {
  const s = String(rawUrl);
  const hashAt = s.indexOf("#");
  const hash = hashAt >= 0 ? s.slice(hashAt) : "";
  const noHash = hashAt >= 0 ? s.slice(0, hashAt) : s;
  const qAt = noHash.indexOf("?");
  const base = qAt >= 0 ? noHash.slice(0, qAt) : noHash;
  const parts = (qAt >= 0 ? noHash.slice(qAt + 1) : "").split("&").filter((p) => p && !/^k(=|$)/.test(p));
  parts.push(`k=${encodeURIComponent(key)}`);
  return `${base}?${parts.join("&")}${hash}`;
}

/**
 * 做一次檢查。obs 是依賴注入（測試用假的）：getUrl() 回目前網址、setUrl(url) 改網址。
 * @param {{ getUrl: () => Promise<string>, setUrl: (url: string) => Promise<void> }} obs
 * @param {string} key @param {{ dry?: boolean }} [opts]
 * @returns {Promise<{ status: "ok" | "fixed" | "fail", reason: string }>}
 *   reason 只有代碼：ok／fixed／would-fix／obs-unreachable／not-live-url／no-env-key／fix-failed／verify-failed
 */
async function checkAndFix(obs, key, { dry = false } = {}) {
  let url;
  try {
    url = await obs.getUrl();
  } catch {
    return { status: "fail", reason: "obs-unreachable" };
  }
  const state = classifyUrl(url, key);
  if (state === "ok") return { status: "ok", reason: "ok" };
  if (state === "other") return { status: "fail", reason: "not-live-url" };
  if (state === "nokey") return { status: "fail", reason: "no-env-key" };
  if (dry) return { status: "fail", reason: "would-fix" };
  try {
    await obs.setUrl(withKey(url, key));
  } catch {
    return { status: "fail", reason: "fix-failed" };
  }
  // 補完回讀一次確認真的寫進去
  try {
    if (classifyUrl(await obs.getUrl(), key) === "ok") return { status: "fixed", reason: "fixed" };
  } catch {}
  return { status: "fail", reason: "verify-failed" };
}

/**
 * 狀態與告警節奏。連續「補不回來」超過 alertAfterMs 才算要告警（給 OBS 開機時間，不是一失敗就寄），
 * 之後每隔 alertEveryMs 最多再提醒一次（寄信那端 notify.ps1 的 Send-Alert 還有一層冷卻）。
 * @param {{ alertAfterMs?: number, alertEveryMs?: number }} [opts]
 */
function createKeyTracker({ alertAfterMs = 10 * 60_000, alertEveryMs = 3 * 60 * 60_000 } = {}) {
  let failSince = -1;
  let lastAlertAt = -1;
  let fixedAt = 0;
  return {
    /** @param {{ status: "ok" | "fixed" | "fail", reason: string }} r @param {number} now */
    observe(r, now) {
      if (r.status === "fixed") fixedAt = now;
      if (r.status !== "fail") {
        failSince = -1;
        lastAlertAt = -1;
        return { alert: false, failing: false, fixedAt };
      }
      if (failSince < 0) failSince = now;
      const due = now - failSince >= alertAfterMs && (lastAlertAt < 0 || now - lastAlertAt >= alertEveryMs);
      if (due) lastAlertAt = now;
      return { alert: due, failing: true, fixedAt };
    },
  };
}

/**
 * 寫 data/obs-live-key.json（給 /admin/ops 讀；原子寫入）。只有代碼與時間，沒有金鑰、沒有網址。
 * @param {string} dataDir @param {{ status: string, reason: string }} r @param {number} now @param {number} fixedAt
 */
function writeStatus(dataDir, r, now, fixedAt) {
  const file = path.join(dataDir, "obs-live-key.json");
  try {
    fs.mkdirSync(dataDir, { recursive: true });
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify({ checkedAt: now, status: r.status, reason: r.reason, fixedAt: fixedAt || null }));
    fs.renameSync(tmp, file);
  } catch {}
}

module.exports = { LIVE_PATH, classifyUrl, withKey, checkAndFix, createKeyTracker, writeStatus };
