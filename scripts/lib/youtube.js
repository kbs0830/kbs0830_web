// YouTube 頻道數據快取（2026-11-29）：給站長後台 /admin/youtube 顯示「雷達週報短片成效」＋「YouTube 導流到網站」。
//
// 用 YouTube Data API v3（公開統計：訂閱數、總觀看、每支影片的觀看／讚／留言），只需要 API key，不需要登入授權。
// 抓到的寫成 data/youtube.json（不進 git）：目前數字＋每天一筆歷史（算「比昨天多幾次」）＋每小時一筆（畫折線）。
// 配額：每次執行約 3～4 單位，一天 10,000 單位，每小時跑一次完全夠。
//
// 設定（.env.local，沒設就什麼都不做）：
//   YOUTUBE_API_KEY=…      Google Cloud 主控台 → 啟用「YouTube Data API v3」→ 建立「API 金鑰」（建議限制只能用這個 API）
//   YOUTUBE_CHANNEL=@你的頻道代碼   （@handle，或 UC 開頭的頻道 ID）
// ⚠️ 這支看不到「觀看時間、點閱率、流量來源」：那是 YouTube Analytics API，要站長本人 OAuth 授權，還沒做。
// ⚠️ 公開 API 的訂閱數只給三位有效數字（例：12,345 → 12,300），這是 YouTube 的限制。
//
// 手動跑：node scripts\lib\youtube.js    由排程工作 kbs0830_YoutubeCache 每小時呼叫 scripts\youtube-cache.ps1

const fs = require("node:fs");
const path = require("node:path");
const { twDate } = require("./tw-time.js");

const REPO = path.resolve(__dirname, "..", "..");
const API = "https://www.googleapis.com/youtube/v3";
const KEEP_DAYS = 120;
const KEEP_HOURS = 24 * 14;

function readEnv() {
  const cfg = {};
  try {
    for (const line of fs.readFileSync(path.join(REPO, ".env.local"), "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*(YOUTUBE_[A-Z_]+)\s*=\s*"?(.*?)"?\s*$/);
      if (m) cfg[m[1]] = m[2];
    }
  } catch {
    // 沒有 .env.local 就當沒設定
  }
  return cfg;
}

const cacheFile = () => process.env.YOUTUBE_CACHE_FILE || path.join(process.env.DATA_DIR || path.join(REPO, "data"), "youtube.json");

/** ISO 8601 時間長度（PT1M5S）→ 秒 */
function durationSeconds(iso) {
  const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso || "");
  if (!m) return 0;
  return (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0);
}

/**
 * 純函式：API 回應 → 新的快取內容（測試用，不碰網路與磁碟）。
 * channel：channels.list 的第一筆；videos：videos.list 的 items；prev：上一份快取（沒有就 null）
 */
function buildCache(channel, videos, prev, now = new Date()) {
  const s = channel.statistics || {};
  const subs = s.hiddenSubscriberCount ? null : Number(s.subscriberCount);
  const list = videos
    .map((v) => ({
      id: v.id,
      title: v.snippet?.title ?? "",
      publishedAt: v.snippet?.publishedAt ?? "",
      durationSec: durationSeconds(v.contentDetails?.duration),
      views: Number(v.statistics?.viewCount ?? 0),
      likes: Number(v.statistics?.likeCount ?? 0),
      comments: Number(v.statistics?.commentCount ?? 0),
    }))
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  const totalViews = Number(s.viewCount ?? 0);

  const today = twDate(now.getTime());
  const history = { ...(prev?.history ?? {}) };
  history[today] = { subs, views: totalViews, byVideo: Object.fromEntries(list.map((v) => [v.id, v.views])) };
  const keepFrom = twDate(now.getTime() - KEEP_DAYS * 864e5);
  for (const d of Object.keys(history)) if (d < keepFrom) delete history[d];

  const hourly = [...(prev?.hourly ?? []), { t: now.getTime(), views: totalViews, subs }].slice(-KEEP_HOURS);

  return {
    fetchedAt: now.toISOString(),
    channel: {
      title: channel.snippet?.title ?? "",
      handle: channel.snippet?.customUrl ?? "",
      subs,
      views: totalViews,
      videos: Number(s.videoCount ?? list.length),
    },
    videos: list,
    history,
    hourly,
  };
}

async function api(endpoint, params, key) {
  const url = `${API}/${endpoint}?${new URLSearchParams({ ...params, key })}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(20_000) });
  const body = await res.json().catch(() => ({}));
  // 錯誤訊息不能帶網址（網址裡有 key）
  if (!res.ok) throw new Error(`${endpoint} ${res.status}：${body.error?.message ?? "未知錯誤"}`);
  return body;
}

async function fetchAll(cfg) {
  const key = cfg.YOUTUBE_API_KEY;
  const ch = cfg.YOUTUBE_CHANNEL;
  const idParam = ch.startsWith("@") ? { forHandle: ch } : ch.startsWith("UC") ? { id: ch } : { forHandle: `@${ch}` };
  const chRes = await api("channels", { part: "snippet,statistics,contentDetails", ...idParam }, key);
  const channel = chRes.items?.[0];
  if (!channel) throw new Error(`找不到頻道「${ch}」（YOUTUBE_CHANNEL 填 @handle 或 UC 開頭的頻道 ID）`);
  const uploads = channel.contentDetails?.relatedPlaylists?.uploads;
  let videos = [];
  if (uploads) {
    const pl = await api("playlistItems", { part: "contentDetails", playlistId: uploads, maxResults: "50" }, key);
    const ids = (pl.items ?? []).map((i) => i.contentDetails?.videoId).filter(Boolean);
    if (ids.length) videos = (await api("videos", { part: "snippet,statistics,contentDetails", id: ids.join(",") }, key)).items ?? [];
  }
  return { channel, videos };
}

function writeAtomic(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(value), "utf8");
  fs.renameSync(tmp, file);
}

async function main() {
  const cfg = readEnv();
  if (!cfg.YOUTUBE_API_KEY || !cfg.YOUTUBE_CHANNEL) {
    console.log("skipped：.env.local 沒有 YOUTUBE_API_KEY / YOUTUBE_CHANNEL");
    return;
  }
  const file = cacheFile();
  let prev = null;
  try {
    prev = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    // 第一次
  }
  try {
    const { channel, videos } = await fetchAll(cfg);
    writeAtomic(file, buildCache(channel, videos, prev));
    console.log(`ok：${channel.snippet?.title}，${videos.length} 支影片`);
  } catch (e) {
    // 失敗時保留舊資料，只記下錯誤，讓後台顯示「上次更新失敗」
    if (prev) writeAtomic(file, { ...prev, lastError: { at: new Date().toISOString(), message: String(e.message || e) } });
    console.error("failed：" + (e.message || e));
    process.exitCode = 1;
  }
}

module.exports = { buildCache, durationSeconds };
if (require.main === module) main();
