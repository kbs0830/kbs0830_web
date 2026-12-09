import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { logEvent, sql, tx } from "@/features/admin/lib/db";

// 雷達 CSV 的個人 API 金鑰（2026-12-03，使用者：「想想看能不能直接生成 api 給他們連結」）。
// Cloudflare Access 會擋程式（curl、Python），所以 API 放在 Access 範圍外（/api/v1/radar-data），改用 Authorization: Bearer <金鑰>。
// - 金鑰 = "kbsr_" + 32 位元組亂數（crypto.randomBytes）的 base64url，只在產生時顯示一次；資料庫（data/admin.db 的 radar_api_keys）只存 SHA-256 雜湊
// - 綁 email（登入的 @nkust.edu.tw 帳號）、建立時間、最後使用時間、到期日（180 天）；一個 email 同時只有一把有效，重新產生＝舊的作廢
// - 金鑰不寫進 log、不接受放在網址（?key=）；操作紀錄只寫 email 跟金鑰前綴

export const KEY_TTL_MS = 180 * 86_400_000;
export const KEY_PREFIX = "kbsr_";
const LAST_USED_GRANULARITY_MS = 60_000; // 最後使用時間最多每分鐘寫一次（不讓每次 API 呼叫都寫資料庫）

export const hashKey = (key: string) => createHash("sha256").update(key).digest("hex");

export type KeyRow = {
  id: number;
  email: string;
  prefix: string;
  created_at: number;
  last_used_at: number | null;
  expires_at: number;
  revoked_at: number | null;
};
const COLS = "id, email, prefix, created_at, last_used_at, expires_at, revoked_at";

/** 產生新金鑰（這個 email 原本有效的全部作廢）。回傳明文金鑰——只有這一次拿得到 */
export function createKey(email: string, now = Date.now()): { key: string; row: KeyRow } {
  const mail = email.trim().toLowerCase();
  const key = KEY_PREFIX + randomBytes(32).toString("base64url");
  return tx(() => {
    sql("UPDATE radar_api_keys SET revoked_at = ? WHERE email = ? AND revoked_at IS NULL").run(now, mail);
    const { lastInsertRowid } = sql("INSERT INTO radar_api_keys (email, key_hash, prefix, created_at, expires_at) VALUES (?, ?, ?, ?, ?)").run(
      mail, hashKey(key), key.slice(0, KEY_PREFIX.length + 5), now, now + KEY_TTL_MS,
    );
    const row = sql(`SELECT ${COLS} FROM radar_api_keys WHERE id = ?`).get(lastInsertRowid) as KeyRow;
    logEvent("radar-key.create", `${mail}（${row.prefix}…）`, now);
    return { key, row };
  });
}

/** 驗金鑰：沒撤銷、沒過期才回那一列，並記最後使用時間。格式不對、查不到都回 null */
export function verifyKey(key: string, now = Date.now()): KeyRow | null {
  if (!key.startsWith(KEY_PREFIX) || key.length > 100) return null;
  const row = sql(`SELECT ${COLS} FROM radar_api_keys WHERE key_hash = ?`).get(hashKey(key)) as KeyRow | undefined;
  if (!row || row.revoked_at !== null || row.expires_at <= now) return null;
  if (row.last_used_at === null || now - row.last_used_at >= LAST_USED_GRANULARITY_MS) {
    sql("UPDATE radar_api_keys SET last_used_at = ? WHERE id = ?").run(now, row.id);
    row.last_used_at = now;
  }
  return row;
}

/** 這個 email 目前有效的那把（頁面顯示狀態用）；沒有回 null */
export function activeKeyOf(email: string, now = Date.now()): KeyRow | null {
  const row = sql(`SELECT ${COLS} FROM radar_api_keys WHERE email = ? AND revoked_at IS NULL AND expires_at > ? ORDER BY id DESC LIMIT 1`).get(email.trim().toLowerCase(), now);
  return (row as KeyRow | undefined) ?? null;
}

/** 使用者自己撤銷（回有沒有撤到） */
export function revokeOwn(email: string, now = Date.now()): boolean {
  const mail = email.trim().toLowerCase();
  return tx(() => {
    const { changes } = sql("UPDATE radar_api_keys SET revoked_at = ? WHERE email = ? AND revoked_at IS NULL").run(now, mail);
    if (Number(changes) > 0) logEvent("radar-key.revoke", `${mail}（本人）`, now);
    return Number(changes) > 0;
  });
}

/** 站長從後台撤銷某一把 */
export function revokeById(id: number, now = Date.now()): boolean {
  return tx(() => {
    const row = sql(`SELECT ${COLS} FROM radar_api_keys WHERE id = ? AND revoked_at IS NULL`).get(id) as KeyRow | undefined;
    if (!row) return false;
    sql("UPDATE radar_api_keys SET revoked_at = ? WHERE id = ?").run(now, id);
    logEvent("radar-key.revoke", `${row.email}（${row.prefix}…，站長）`, now);
    return true;
  });
}

/** 後台列表：最近的 200 把（含已撤銷、過期的） */
export const listKeys = (): KeyRow[] => sql(`SELECT ${COLS} FROM radar_api_keys ORDER BY id DESC LIMIT 200`).all() as KeyRow[];
