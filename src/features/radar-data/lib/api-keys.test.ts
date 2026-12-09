import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { __closeDb, getDb, recentEvents } from "@/features/admin/lib/db";
import { KEY_TTL_MS, activeKeyOf, createKey, hashKey, listKeys, revokeById, revokeOwn, verifyKey } from "@/features/radar-data/lib/api-keys";

beforeEach(() => vi.stubEnv("ADMIN_DB_FILE", ":memory:"));
afterEach(() => { __closeDb(); vi.unstubAllEnvs(); });

const T0 = 1_800_000_000_000;

describe("雷達 API 金鑰", () => {
  it("金鑰夠長、前綴固定、每次不同；資料庫只存 SHA-256 雜湊，找不到明文", () => {
    const a = createKey("a@nkust.edu.tw", T0).key;
    const b = createKey("b@nkust.edu.tw", T0).key;
    expect(a).toMatch(/^kbsr_[A-Za-z0-9_-]{43}$/);
    expect(a).not.toBe(b);
    const rows = getDb().prepare("SELECT * FROM radar_api_keys").all() as Record<string, unknown>[];
    expect(JSON.stringify(rows)).not.toContain(a.slice(6));
    expect(rows.map((r) => r.key_hash)).toContain(hashKey(a));
    expect(hashKey(a)).toMatch(/^[0-9a-f]{64}$/);
    expect(rows[0].prefix).toBe(a.slice(0, 10));
  });

  it("對的金鑰通過、記最後使用時間（一分鐘內不重寫）；email 存小寫", () => {
    const { key } = createKey("Stu@NKUST.edu.tw", T0);
    expect(verifyKey(key, T0 + 1000)?.email).toBe("stu@nkust.edu.tw");
    expect(listKeys()[0].last_used_at).toBe(T0 + 1000);
    verifyKey(key, T0 + 2000);
    expect(listKeys()[0].last_used_at).toBe(T0 + 1000);
    verifyKey(key, T0 + 70_000);
    expect(listKeys()[0].last_used_at).toBe(T0 + 70_000);
  });

  it("錯誤金鑰、格式不對、改一個字元、超長 → null", () => {
    const { key } = createKey("a@nkust.edu.tw", T0);
    expect(verifyKey("kbsr_" + "x".repeat(43), T0)).toBeNull();
    expect(verifyKey(key.slice(0, -1) + (key.endsWith("A") ? "B" : "A"), T0)).toBeNull();
    expect(verifyKey(hashKey(key), T0)).toBeNull();
    expect(verifyKey("", T0)).toBeNull();
    expect(verifyKey(key + "x".repeat(100), T0)).toBeNull();
  });

  it("180 天到期：前一刻有效、到期那刻無效", () => {
    const { key, row } = createKey("a@nkust.edu.tw", T0);
    expect(KEY_TTL_MS).toBe(180 * 86_400_000);
    expect(row.expires_at).toBe(T0 + KEY_TTL_MS);
    expect(verifyKey(key, T0 + KEY_TTL_MS - 1)).not.toBeNull();
    expect(verifyKey(key, T0 + KEY_TTL_MS)).toBeNull();
    expect(activeKeyOf("a@nkust.edu.tw", T0 + KEY_TTL_MS)).toBeNull();
  });

  it("重新產生：舊的立刻作廢、新的可用；別人的不受影響", () => {
    const old = createKey("a@nkust.edu.tw", T0).key;
    const other = createKey("b@nkust.edu.tw", T0).key;
    const fresh = createKey("a@nkust.edu.tw", T0 + 1000).key;
    expect(verifyKey(old, T0 + 2000)).toBeNull();
    expect(verifyKey(fresh, T0 + 2000)?.email).toBe("a@nkust.edu.tw");
    expect(verifyKey(other, T0 + 2000)?.email).toBe("b@nkust.edu.tw");
  });

  it("本人撤銷、站長撤銷：之後驗不過；操作紀錄有寫（不含金鑰）", () => {
    const a = createKey("a@nkust.edu.tw", T0);
    const b = createKey("b@nkust.edu.tw", T0);
    expect(revokeOwn("a@nkust.edu.tw", T0 + 1)).toBe(true);
    expect(revokeOwn("a@nkust.edu.tw", T0 + 2)).toBe(false);
    expect(verifyKey(a.key, T0 + 3)).toBeNull();
    expect(revokeById(b.row.id, T0 + 4)).toBe(true);
    expect(revokeById(b.row.id, T0 + 5)).toBe(false);
    expect(verifyKey(b.key, T0 + 6)).toBeNull();
    const log = JSON.stringify(recentEvents(20));
    expect(log).toContain("radar-key.revoke");
    expect(log).not.toContain(a.key);
    expect(log).not.toContain(b.key);
  });
});
