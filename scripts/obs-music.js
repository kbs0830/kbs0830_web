// 直播用：依台灣時間，讓 OBS 的「媒體」來源自動播放分時段的無版權背景音樂，換時段時音量淡出再淡入；
// 正在播的曲名寫到 data/now-music.json，/radar/live 左下角讀它顯示「♪ 曲名 · 作者」。
// 為什麼不用 VLC 來源：這台沒裝 VLC，OBS 的來源種類也沒有 vlc_source，所以用 ffmpeg_source 一首一首換檔
// （ffmpeg_source 一次只能放一個檔；曲目播完由這支腳本接下一首）。
//
// 音樂檔在 repo 外面：%USERPROFILE%\Music\kbs0830-live\<時段資料夾>\*.mp3，tracks.json 寫曲名／作者（YouTube 音效庫「不需註明出處」）。不要 commit 進 git。
// 時段、音量（dB）在下面的 SLOTS，深夜最低。
//
// 用法：node scripts/obs-music.js            （常駐；啟動時機見 Startup 資料夾的 start-live-stream.bat，跟 obs-watch.js 一起起）
//   OBS_WS=ws://localhost:4455  OBS_MUSIC_SOURCE=媒體  MUSIC_DIR=<音樂資料夾>  DATA_DIR=<now-music.json 放哪>
//   MUSIC_FAKE_TIME=HH:MM  假裝現在是這個台灣時間（之後照真實速度走），測試用
//   MUSIC_FADE_MS=5000  淡出／淡入各幾毫秒    MUSIC_DRY=1  只印不動 OBS    MUSIC_LOCK_PORT=47832
// OBS 要開 WebSocket（工具 → WebSocket 伺服器設定，目前沒密碼）。同時只會跑一份（綁本機 port 47832 當鎖）。
// OBS 還沒開、重開、斷線：每 5 秒重連，接回去後按現在的時段繼續播。CommonJS，不要改成 ESM。
// 不碰 YouTube、不碰串流設定（不呼叫 GetStreamServiceSettings，免得讀到串流金鑰）。

"use strict";
const fs = require("node:fs");
const net = require("node:net");
const os = require("node:os");
const path = require("node:path");
const { setTimeout: sleep } = require("node:timers/promises");

const WS_URL = process.env.OBS_WS || "ws://localhost:4455";
const SOURCE = process.env.OBS_MUSIC_SOURCE || "媒體";
const MUSIC_DIR = process.env.MUSIC_DIR || path.join(os.homedir(), "Music", "kbs0830-live");
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, "..", "data");
const NOW_FILE = path.join(DATA_DIR, "now-music.json");
const ORIGINAL_FILE = path.join(DATA_DIR, "obs-music-original.json");
const FADE_MS = Number(process.env.MUSIC_FADE_MS) || 5_000;
const LOCK_PORT = Number(process.env.MUSIC_LOCK_PORT) || 47832;
const DRY = process.env.MUSIC_DRY === "1";
const TICK_MS = 1_000;
const HEARTBEAT_MS = 20_000; // now-music.json 至少這麼久更新一次；網站看到超過幾分鐘沒更新就當作沒在播

// 時段（台灣時間，分鐘數 [from, to)）與音量（dB；OBS 輸入音量）。深夜最低。
const SLOTS = [
  { key: "1-night", from: 0, to: 390, db: -36 }, //   00:00–06:30 宵禁，環境音
  { key: "2-morning", from: 390, to: 540, db: -28 }, // 06:30–09:00
  { key: "3-day", from: 540, to: 1080, db: -24.5 }, //  09:00–18:00（原本「媒體」的音量）
  { key: "4-evening", from: 1080, to: 1260, db: -27 }, // 18:00–21:00
  { key: "5-late", from: 1260, to: 1440, db: -32 }, //   21:00–24:00
];

const log = (...a) => console.log(new Date().toISOString(), ...a);
const dbToMul = (db) => 10 ** (db / 20);

// ---- 時間（可假裝）----
const fakeOffset = (() => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(process.env.MUSIC_FAKE_TIME || "");
  if (!m) return 0;
  const cur = twMinutes(Date.now());
  return (Number(m[1]) * 60 + Number(m[2]) - cur) * 60_000;
})();
function twMinutes(ms) {
  const d = new Date(ms + 8 * 3600_000);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}
const nowMs = () => Date.now() + fakeOffset;
const currentSlot = () => {
  const m = twMinutes(nowMs());
  return SLOTS.find((s) => m >= s.from && m < s.to) ?? SLOTS[0];
};

// ---- 曲目 ----
function loadTracks(slot) {
  const dir = path.join(MUSIC_DIR, slot.key);
  let meta = [];
  try {
    meta = JSON.parse(fs.readFileSync(path.join(MUSIC_DIR, "tracks.json"), "utf8")).slots?.[slot.key]?.tracks ?? [];
  } catch {
    /* 沒有 tracks.json：曲名從檔名猜 */
  }
  let files = [];
  try {
    files = fs.readdirSync(dir).filter((f) => /\.(mp3|m4a|wav|ogg|flac)$/i.test(f));
  } catch {
    return [];
  }
  return files.map((f) => {
    const m = meta.find((t) => t.file === f);
    if (m) return { file: path.join(dir, f), title: m.title, artist: m.artist };
    const [artist, ...rest] = f.replace(/\.[^.]+$/, "").split(" - ");
    return { file: path.join(dir, f), title: rest.join(" - ") || artist, artist: rest.length ? artist : "" };
  });
}
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---- now-music.json ----
function writeNow(track, slot) {
  const value = track
    ? { title: track.title, artist: track.artist, slot: slot.key, startedAt: track.startedAt, updatedAt: Date.now() }
    : { title: null, artist: null, slot: null, startedAt: null, updatedAt: Date.now() };
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = `${NOW_FILE}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(value));
    fs.renameSync(tmp, NOW_FILE);
  } catch (err) {
    log("寫 now-music.json 失敗：", err.message);
  }
}

// ---- OBS WebSocket（v5，無密碼）----
function connectObs() {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(WS_URL);
    const pending = new Map();
    let n = 0;
    let identified = false;
    const timer = setTimeout(() => {
      ws.close();
      reject(new Error("OBS 沒回應"));
    }, 8_000);
    const api = {
      closed: false,
      request(requestType, requestData) {
        return new Promise((res, rej) => {
          if (api.closed) return rej(new Error("OBS 已斷線"));
          const requestId = `m${++n}`;
          const t = setTimeout(() => {
            pending.delete(requestId);
            rej(new Error(`${requestType} 逾時`));
          }, 8_000);
          pending.set(requestId, { res, rej, t });
          ws.send(JSON.stringify({ op: 6, d: { requestType, requestId, requestData } }));
        });
      },
      close: () => ws.close(),
    };
    ws.onerror = () => {
      if (!identified) {
        clearTimeout(timer);
        reject(new Error("連不上 OBS WebSocket"));
      }
    };
    ws.onclose = () => {
      api.closed = true;
      for (const p of pending.values()) {
        clearTimeout(p.t);
        p.rej(new Error("OBS 已斷線"));
      }
      pending.clear();
    };
    ws.onmessage = (e) => {
      const m = JSON.parse(String(e.data));
      if (m.op === 0) ws.send(JSON.stringify({ op: 1, d: { rpcVersion: 1, eventSubscriptions: 0 } }));
      else if (m.op === 2) {
        identified = true;
        clearTimeout(timer);
        resolve(api);
      } else if (m.op === 7) {
        const p = pending.get(m.d.requestId);
        if (!p) return;
        pending.delete(m.d.requestId);
        clearTimeout(p.t);
        if (m.d.requestStatus?.result) p.res(m.d.responseData ?? {});
        else p.rej(new Error(`${m.d.requestType} 失敗 ${m.d.requestStatus?.code} ${m.d.requestStatus?.comment ?? ""}`));
      }
    };
  });
}

const setVolumeMul = (obs, mul) => (DRY ? Promise.resolve() : obs.request("SetInputVolume", { inputName: SOURCE, inputVolumeMul: Math.max(0, Math.min(20, mul)) }));
const getVolumeMul = async (obs) => (await obs.request("GetInputVolume", { inputName: SOURCE })).inputVolumeMul;

/** 音量線性（倍率）漸變；步長 200ms */
async function fade(obs, from, to, ms) {
  const steps = Math.max(1, Math.round(ms / 200));
  for (let i = 1; i <= steps; i++) {
    await setVolumeMul(obs, from + ((to - from) * i) / steps);
    await sleep(ms / steps);
  }
}

// ---- 播放狀態 ----
const state = { slotKey: null, queue: [], track: null, lastWrite: 0 };

function nextTrack(slot) {
  if (!state.queue.length) {
    const all = loadTracks(slot);
    if (!all.length) return null;
    let q = shuffle(all);
    // 重新洗牌時，別讓剛播完的那首又排第一首
    if (q.length > 1 && state.track && q[0].file === state.track.file) q.push(q.shift());
    state.queue = q;
  }
  return state.queue.shift();
}

async function playTrack(obs, track, slot) {
  log(`播 [${slot.key}] ${track.title}${track.artist ? ` — ${track.artist}` : ""}`);
  if (!DRY) {
    await obs.request("SetInputSettings", { inputName: SOURCE, inputSettings: { local_file: track.file.replaceAll("\\", "/"), looping: false, close_when_inactive: false, restart_on_activate: true }, overlay: true });
    await obs.request("TriggerMediaInputAction", { inputName: SOURCE, mediaAction: "OBS_WEBSOCKET_MEDIA_INPUT_ACTION_RESTART" });
  }
  state.track = { ...track, startedAt: Date.now() };
  writeNow(state.track, slot);
  state.lastWrite = Date.now();
}

/** 換時段：（有在播就）淡出 → 換成新時段的曲子 → 淡入到新時段的音量 */
async function enterSlot(obs, slot) {
  const first = state.slotKey === null;
  const target = dbToMul(slot.db);
  if (!first && state.track) {
    const cur = await getVolumeMul(obs);
    log(`換時段 ${state.slotKey} → ${slot.key}：淡出 ${FADE_MS / 1000} 秒`);
    await fade(obs, cur, 0, FADE_MS);
  } else {
    await setVolumeMul(obs, 0);
  }
  state.queue = [];
  state.slotKey = slot.key;
  const track = nextTrack(slot);
  if (!track) {
    log(`${slot.key} 沒有曲子（${path.join(MUSIC_DIR, slot.key)}）`);
    state.track = null;
    writeNow(null);
    return;
  }
  await playTrack(obs, track, slot);
  log(`淡入到 ${slot.db} dB`);
  await fade(obs, 0, target, FADE_MS);
}

/** 第一次接上 OBS：把原本「媒體」放的檔案記到 data/obs-music-original.json（要還原時用），並確認來源存在 */
async function rememberOriginal(obs) {
  const cur = await obs.request("GetInputSettings", { inputName: SOURCE });
  if (cur.inputKind !== "ffmpeg_source") throw new Error(`來源「${SOURCE}」不是 ffmpeg_source（${cur.inputKind}）`);
  const file = cur.inputSettings?.local_file;
  if (file && !file.replaceAll("\\", "/").startsWith(MUSIC_DIR.replaceAll("\\", "/")) && !fs.existsSync(ORIGINAL_FILE)) {
    const vol = await getVolumeMul(obs);
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(ORIGINAL_FILE, JSON.stringify({ local_file: file, looping: cur.inputSettings.looping ?? true, inputVolumeMul: vol, savedAt: new Date().toISOString() }, null, 2));
    log("原本的「媒體」設定已記到", ORIGINAL_FILE);
  }
}

async function session(obs) {
  await rememberOriginal(obs);
  state.slotKey = null; // 重連後：照現在時段從頭接上
  state.track = null;
  for (;;) {
    const slot = currentSlot();
    if (slot.key !== state.slotKey) {
      await enterSlot(obs, slot);
    } else if (state.track) {
      const st = await obs.request("GetMediaInputStatus", { inputName: SOURCE });
      const file = (await obs.request("GetInputSettings", { inputName: SOURCE })).inputSettings?.local_file;
      const expected = state.track.file.replaceAll("\\", "/");
      if (!DRY && (st.mediaState === "OBS_MEDIA_STATE_ENDED" || st.mediaState === "OBS_MEDIA_STATE_STOPPED" || st.mediaState === "OBS_MEDIA_STATE_NONE" || file !== expected)) {
        // 播完了（或被人手動換掉／停掉）：接下一首，音量照這個時段的設定，先淡入 2 秒
        const next = nextTrack(slot);
        if (next) {
          await setVolumeMul(obs, 0);
          await playTrack(obs, next, slot);
          await fade(obs, 0, dbToMul(slot.db), 2_000);
        }
      } else if (Date.now() - state.lastWrite > HEARTBEAT_MS) {
        writeNow(state.track, slot);
        state.lastWrite = Date.now();
      }
    } else if (Date.now() - state.lastWrite > HEARTBEAT_MS) {
      // 這個時段沒有曲子：每分鐘再試一次（也許剛放進檔案）
      state.slotKey = null;
      state.lastWrite = Date.now();
    }
    await sleep(TICK_MS);
  }
}

async function main() {
  // 單一執行個體：綁不到 port 就代表已經有一份在跑
  await new Promise((resolve) => {
    const srv = net.createServer().once("error", () => {
      log("已經有一份在跑，結束");
      process.exit(0);
    });
    srv.listen(LOCK_PORT, "127.0.0.1", resolve);
  });

  log(`開始：OBS 來源「${SOURCE}」，音樂資料夾 ${MUSIC_DIR}${fakeOffset ? `，假裝現在是台灣 ${process.env.MUSIC_FAKE_TIME}` : ""}${DRY ? "（dry-run）" : ""}`);
  let warned = false;
  for (;;) {
    let obs;
    try {
      obs = await connectObs();
      warned = false;
      log("已連上 OBS");
      await session(obs);
    } catch (err) {
      if (!warned || obs) log("等 5 秒後重連：", err.message);
      warned = true;
    } finally {
      obs?.close();
      writeNow(null); // OBS 不在／出錯：網站不要顯示舊曲名
    }
    await sleep(5_000);
  }
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
