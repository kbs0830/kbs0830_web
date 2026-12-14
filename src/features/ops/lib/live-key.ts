import "server-only";
import type { ViewTile } from "@/features/admin/components/AdminView";
import { dataFile, readJsonFile } from "@/shared/server/data-file";
import { twClock } from "@/shared/format";

// 直播金鑰檢查的狀態（2026-12-08）：scripts/obs-watch.js 每 5 分鐘檢查 OBS 瀏覽器來源網址有沒有帶對的 k=，
// 結果寫 data/obs-live-key.json（只有代碼與時間，沒有金鑰）。這裡把它變成 /admin/ops 的一格。

type LiveKeyFile = { checkedAt: number; status: "ok" | "fixed" | "fail"; reason: string; fixedAt: number | null };

/** 超過這麼久沒更新＝obs-watch 沒在跑（檢查間隔 5 分鐘） */
const STALE_MS = 15 * 60_000;
/** 補回後多久內還顯示「已自動補回」 */
const FIXED_SHOWN_MS = 24 * 3600_000;

const REASON: Record<string, string> = {
  "obs-unreachable": "連不上 OBS",
  "not-live-url": "來源網址不是 /radar/live",
  "no-env-key": ".env.local 沒有金鑰",
  "fix-failed": "改網址失敗",
  "verify-failed": "改了但沒生效",
  "would-fix": "dry-run",
};

/**
 * 直播暫停中（2026-12-09 起使用者決定先不直播，obs-watch 跟著停）：沒在檢查是正常的，不要一直亮 --warn 假警報（2026-12-14 後台整理）。
 * 恢復直播時改回 false，「沒在檢查」就會再變成告警色
 */
export const LIVE_STREAM_PAUSED = true;

export function liveKeyTile(f: LiveKeyFile | null, now: number, { paused = LIVE_STREAM_PAUSED }: { paused?: boolean } = {}): ViewTile {
  const label = "直播金鑰";
  const stale = !f || now - f.checkedAt > STALE_MS;
  if (paused && stale) return { label, value: "暫停中", tone: "muted", sub: f ? `直播 12/09 起暫停・上次檢查 ${twClock(f.checkedAt)}` : "直播 12/09 起暫停" };
  if (!f) return { label, value: "—", sub: "還沒有檢查紀錄（obs-watch 沒在跑？）" };
  if (now - f.checkedAt > STALE_MS) return { label, value: "沒在檢查", tone: "warn", sub: `上次 ${twClock(f.checkedAt)}（obs-watch 沒在跑？）` };
  if (f.status === "fail") return { label, value: "異常", tone: "warn", sub: `直播可能是延遲版：${REASON[f.reason] ?? f.reason}` };
  if (f.status === "ok" && f.fixedAt && now - f.fixedAt < FIXED_SHOWN_MS) return { label, value: `已自動補回 ${twClock(f.fixedAt)}`, tone: "ok" };
  if (f.status === "fixed") return { label, value: `已自動補回 ${twClock(f.fixedAt ?? f.checkedAt)}`, tone: "ok" };
  return { label, value: "正常", tone: "ok", sub: `${twClock(f.checkedAt)} 檢查` };
}

export function readLiveKeyTile(now = Date.now()): ViewTile {
  return liveKeyTile(readJsonFile<LiveKeyFile>(dataFile(null, "obs-live-key.json")), now);
}
