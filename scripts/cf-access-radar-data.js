// @ts-check
// 建／更新 Cloudflare Access app「kbs0830 雷達資料下載」（2026-12-03，使用者：「登錄如果用@nkust.edu.tw結尾的google帳號！可以看到csv檔案（只有csv檔案下載）」）。
// 可重跑：已經有就更新成下面的設定，沒有就建立；不碰「kbs0830 站長後台」那個 app 跟它的原則。
//   node scripts/cf-access-radar-data.js          建立／更新，並把 AUD 寫進正式站 .env.local 的 CF_ACCESS_AUD_RADAR_DATA
//   node scripts/cf-access-radar-data.js --dry    只印會做什麼，不改 Cloudflare、不寫檔
// 範圍：kbs0830.com/radar-data、/en/radar-data、/api/radar-data（各含底下的路徑）。
// 登入方式：沿用 Google 身分提供者（類型 google）；原則：email 網域 nkust.edu.tw ＋ 站長本人（ADMIN_EMAIL，方便測試）。
// 金鑰：.env.local 的 CLOUDFLARE_CONFIG_TOKEN（Access 應用程式與原則：編輯）。不印出來。網站端另有 src/features/radar-data/lib/access.ts 再驗一次。

"use strict";
const path = require("node:path");
const { readEnvFile, writeEnvVar, ENV_FILE } = require("./lib/env-file");

const API = "https://api.cloudflare.com/client/v4";
const APP_NAME = "kbs0830 雷達資料下載";
const POLICY_NAME = "nkust 網域與站長";
const DOMAIN = "nkust.edu.tw";
const PATHS = ["/radar-data", "/en/radar-data", "/api/radar-data"];
const dry = process.argv.includes("--dry");

// 在 worktree 裡跑也寫到正式站那份 .env.local（.claude/worktrees/<名字> 往上三層）
const wt = ENV_FILE.split(path.sep).join("/").indexOf("/.claude/worktrees/");
const envFile = wt >= 0 ? path.join(ENV_FILE.split(path.sep).join("/").slice(0, wt), ".env.local") : ENV_FILE;
const env = { ...readEnvFile(envFile), ...Object.fromEntries(Object.entries(process.env).filter(([, v]) => v)) };

/** @template T @param {string} p @param {RequestInit} [init] @returns {Promise<T>} */
async function cf(p, init) {
  const token = env.CLOUDFLARE_CONFIG_TOKEN;
  if (!token) throw new Error("沒有 CLOUDFLARE_CONFIG_TOKEN");
  const res = await fetch(`${API}${p}`, { ...init, signal: AbortSignal.timeout(15000), headers: { authorization: `Bearer ${token}`, "content-type": "application/json" } });
  const body = /** @type {any} */ (await res.json());
  if (!body.success) throw new Error(`${init?.method ?? "GET"} ${p}: ${(body.errors ?? []).map((/** @type {any} */ e) => e.message).join("；") || res.status}`);
  return body.result;
}

async function main() {
  const adminEmail = env.ADMIN_EMAIL?.trim();
  if (!adminEmail) throw new Error("沒有 ADMIN_EMAIL");
  const zones = await cf(`/zones?name=kbs0830.com`);
  const acc = /** @type {any} */ (zones)[0]?.account?.id;
  if (!acc) throw new Error("找不到 kbs0830.com");
  const idps = /** @type {{ id: string; type: string }[]} */ (await cf(`/accounts/${acc}/access/identity_providers`));
  const google = idps.find((i) => i.type === "google");
  if (!google) throw new Error("找不到 Google 身分提供者");

  const destinations = PATHS.flatMap((p) => [`kbs0830.com${p}`, `kbs0830.com${p}/*`]).map((uri) => ({ type: "public", uri }));
  const appBody = {
    name: APP_NAME, type: "self_hosted", domain: `kbs0830.com${PATHS[0]}`, destinations,
    allowed_idps: [google.id], auto_redirect_to_identity: true, app_launcher_visible: false, session_duration: "24h",
  };
  const policyBody = {
    name: POLICY_NAME, decision: "allow",
    include: [{ email_domain: { domain: DOMAIN } }, { email: { email: adminEmail } }],
  };
  if (dry) {
    console.log("DRY:", JSON.stringify({ appBody, policyBody: { ...policyBody, include: ["email_domain:" + DOMAIN, "email:<ADMIN_EMAIL>"] } }, null, 2));
    return;
  }

  const apps = /** @type {any[]} */ (await cf(`/accounts/${acc}/access/apps`));
  let app = apps.find((a) => a.name === APP_NAME);
  app = app
    ? await cf(`/accounts/${acc}/access/apps/${app.id}`, { method: "PUT", body: JSON.stringify({ ...appBody, policies: (app.policies ?? []).map((/** @type {any} */ p, /** @type {number} */ i) => ({ id: p.id, precedence: p.precedence ?? i + 1 })) }) })
    : await cf(`/accounts/${acc}/access/apps`, { method: "POST", body: JSON.stringify(appBody) });
  const a = /** @type {any} */ (app);
  console.log(`app: ${a.name}（${a.id}）`);

  const pols = /** @type {any[]} */ (await cf(`/accounts/${acc}/access/apps/${a.id}/policies`));
  const have = pols.find((p) => p.name === POLICY_NAME);
  const pol = /** @type {any} */ (have
    ? await cf(`/accounts/${acc}/access/apps/${a.id}/policies/${have.id}`, { method: "PUT", body: JSON.stringify({ ...policyBody, precedence: 1 }) })
    : await cf(`/accounts/${acc}/access/apps/${a.id}/policies`, { method: "POST", body: JSON.stringify({ ...policyBody, precedence: 1 }) }));
  console.log(`policy: ${pol.name}（${pol.id}）include = email_domain ${DOMAIN} ＋ 站長本人`);

  writeEnvVar("CF_ACCESS_AUD_RADAR_DATA", a.aud, envFile);
  console.log(`CF_ACCESS_AUD_RADAR_DATA 已寫入 ${envFile}（網站要重啟才讀得到）`);
  console.log("scope:", destinations.map((d) => d.uri).join(", "));
}

main().catch((e) => { console.error("失敗：", e.message); process.exit(1); });
