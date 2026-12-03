// @ts-check
// 雷達 CSV 的「外部資料」：小港時刻表（表定／實際／延誤）、RCKH METAR、飛機資料庫（OpenSky）（2026-12-03）。
// 記錄器（radar-flights.js）是同步寫檔，所以外部資料一律「背景抓好存在 data/，寫 CSV 時只讀快取」：
//   - 看板：每 10 分鐘抓小港高雄國際航空站的政府開放資料（4 個 JSON），依日期累積在 data/radar-board.json（留 3 天；班次飛走後還是在表上，抓不到也留最後一次的值）
//   - METAR：aviationweather.gov（NOAA，美國政府公開資料）每 30 分鐘抓 RCKH 近幾小時，存 data/radar-metar.json（最多 400 筆）
//   - 飛機資料庫：OpenSky Network 的 aircraftDatabase.csv（約 94 MB）每 30 天下載一次到 data/opensky-aircraft.csv，
//     只替「看過的 icao24」串流掃一遍，結果存 data/aircraft-meta.json（每架一筆，找不到記 miss）
// 任何一個壞掉都只是那幾欄留空，不影響 CSV 本身。不碰座標。

const fs = require("node:fs");
const path = require("node:path");
const readline = require("node:readline");
const { Readable } = require("node:stream");
const { pipeline } = require("node:stream/promises");
const { twDate } = require("./tw-time");
const { iataFlight } = require("./airline-codes");

const KHH_BASE = "https://www.kia.gov.tw/Announce/NewsArea/InstantSchedule_";
const KHH_FILES = /** @type {const} */ ([["INTDEP", "dep", true], ["INTARR", "arr", true], ["DOMDEP", "dep", false], ["DOMARR", "arr", false]]);
const METAR_URL = "https://aviationweather.gov/api/data/metar?ids=RCKH&format=raw";
const AIRCRAFT_DB_URL = "https://s3.opensky-network.org/data-samples/metadata/aircraftDatabase.csv";
const BOARD_EVERY_MS = 10 * 60_000;
const METAR_EVERY_MS = 30 * 60_000;
const META_EVERY_MS = 10 * 60_000;
const DB_MAX_AGE_MS = 30 * 86400_000;
const RETRY_MS = 60 * 60_000;
const MATCH_WINDOW_MIN = 4 * 60; // 看板的表定時間跟雷達看到的時間差超過 4 小時就不算同一班

// ── 看板 ───────────────────────────────────────────────────────────

/** 看板的一個 JSON（小港航班列）→ 我們留的欄位。dir：dep／arr。只留班號、表定、實際、狀態 @param {any} rows @param {"dep" | "arr"} dir */
function parseBoardRows(rows, dir) {
  const hm = (/** @type {unknown} */ s) => {
    const m = String(s ?? "").match(/(\d{2}):?(\d{2})$/);
    return m ? `${m[1]}:${m[2]}` : null;
  };
  const out = [];
  for (const r of Array.isArray(rows) ? rows : []) {
    const code = String(r?.airLineNum ?? "").trim().toUpperCase();
    const s = hm(r?.expectTime);
    if (!code || !s) continue;
    const real = hm(r?.realTime);
    out.push({ c: code, d: dir, s, r: real, done: r.airFlyStatus === "離站" || r.airFlyStatus === "抵達", st: String(r.airFlyStatus ?? "") });
  }
  return out;
}

/** 把一次抓到的列併進當天（同班號＋方向＋表定時間覆蓋成新值，沒有的保留）；只留最近 3 天 @param {any} board @param {string} date @param {any[]} rows */
function mergeBoard(board, date, rows) {
  const day = (board.days[date] = board.days[date] || {});
  for (const r of rows) day[`${r.c}|${r.d}|${r.s}`] = r;
  for (const k of Object.keys(board.days)) if (k < twDate(Date.parse(`${date}T00:00:00+08:00`) - 2 * 86400_000)) delete board.days[k];
  return board;
}

const minOfDay = (/** @type {string} */ hm) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));

/**
 * 架次 → 看板上的班次。callsign 轉成時刻表班號（CAL0126→CI126），在當天的看板裡找；
 * khhOp 有值就只看對應方向（arrival→arr、departure→dep）；同班號同方向有好幾列時取表定時間離架次中間時間最近的，差超過 4 小時不算。
 * delay_min＝（實際或預計）− 表定；跨午夜修正。actual_time 只有「已起飛／已抵達」才填（延誤中的預計時間不算實際）。回傳都是台灣時間 ISO（到分鐘）。
 * @param {any} board @param {string} callsign @param {"arrival" | "departure" | ""} khhOp @param {number} midMs
 */
function matchBoard(board, callsign, khhOp, midMs) {
  const code = callsign ? iataFlight(callsign) : null;
  if (!code) return null;
  const date = twDate(midMs);
  const day = (board && board.days && board.days[date]) || null;
  if (!day) return null;
  const dirs = khhOp === "arrival" ? ["arr"] : khhOp === "departure" ? ["dep"] : ["arr", "dep"];
  const midMin = minOfDay(new Date(midMs + 8 * 3600_000).toISOString().slice(11, 16));
  let best = null;
  let bestGap = Infinity;
  for (const r of Object.values(day)) {
    if (r.c !== code || !dirs.includes(r.d)) continue;
    const gap = Math.abs(minOfDay(r.s) - midMin);
    if (gap < bestGap) {
      best = r;
      bestGap = gap;
    }
  }
  if (!best || bestGap > MATCH_WINDOW_MIN) return null;
  const iso = (/** @type {string} */ hm, /** @type {number} */ addDay) => {
    const t = Date.parse(`${date}T${hm}:00+08:00`) + addDay * 86400_000;
    return `${new Date(t + 8 * 3600_000).toISOString().slice(0, 16)}+08:00`;
  };
  let delay = null;
  let actualIso = "";
  if (best.r) {
    let d = minOfDay(best.r) - minOfDay(best.s);
    if (d < -12 * 60) d += 24 * 60;
    else if (d > 12 * 60) d -= 24 * 60;
    delay = d;
    if (best.done) actualIso = iso(best.r, minOfDay(best.r) < minOfDay(best.s) - 12 * 60 ? 1 : 0);
  }
  return { flight_no: best.c, direction: best.d, scheduled_time: iso(best.s, 0), actual_time: actualIso, delay_min: delay };
}

// ── METAR ──────────────────────────────────────────────────────────

/**
 * METAR／SPECI 原文 → 欄位。obsMs 要靠 now（原文只有「日 時分Z」，月份年份用最接近 now 的、不晚於 now 一天的那個月）。
 * 風 dddffKT／VRB／00000KT（風向 VRB 或靜風留空）、能見度 4 位數公尺或 CAVOK（＝9999）、溫度 TT/DD（M＝負）、QNH Q1019 或 A3010（inHg×100 → hPa）。
 * @param {string} raw @param {number} now
 */
function parseMetar(raw, now) {
  const line = String(raw).trim();
  const t = line.match(/^(?:METAR|SPECI)\s+([A-Z]{4})\s+(\d{2})(\d{2})(\d{2})Z\b/);
  if (!t) return null;
  const [, , dd, hh, mm] = t;
  const base = new Date(now);
  /** @type {number | null} */
  let obs = null;
  for (const back of [0, 1]) {
    const cand = Date.UTC(base.getUTCFullYear(), base.getUTCMonth() - back, Number(dd), Number(hh), Number(mm));
    if (new Date(cand).getUTCDate() === Number(dd) && cand <= now + 86400_000) {
      obs = cand;
      break;
    }
  }
  if (obs === null) return null;
  const wind = line.match(/\s(VRB|\d{3})(\d{2,3})(?:G\d{2,3})?KT\b/);
  const vis = line.match(/\s(\d{4})(?=\s)/);
  const temp = line.match(/\s(M?\d{2})\/(M?\d{2})?(?=\s)/);
  const q = line.match(/\sQ(\d{4})\b/);
  const a = line.match(/\sA(\d{4})\b/);
  const sgn = (/** @type {string} */ v) => (v.startsWith("M") ? -Number(v.slice(1)) : Number(v));
  return {
    t: obs,
    raw: line,
    wind_dir: wind && wind[1] !== "VRB" && Number(wind[2]) > 0 ? Number(wind[1]) : null,
    wind_kt: wind ? Number(wind[2]) : null,
    visibility_m: /\sCAVOK\b/.test(line) ? 9999 : vis ? Number(vis[1]) : null,
    temp_c: temp ? sgn(temp[1]) : null,
    qnh: q ? Number(q[1]) : a ? Math.round(Number(a[1]) * 0.3386389) : null,
  };
}

/** 該小時「最近一份」METAR：發布時間在 [整點前 60 分, 整點後 60 分) 之內最晚的一份（這一小時內有就用這一小時內的，沒有就用整點前最近的） @param {any[]} reports @param {number} hourStartMs */
function pickMetar(reports, hourStartMs) {
  let best = null;
  for (const r of reports || []) if (r.t >= hourStartMs - 3600_000 && r.t < hourStartMs + 3600_000 && (!best || r.t > best.t)) best = r;
  return best;
}

// ── 飛機資料庫 ─────────────────────────────────────────────────────

/** CSV 一列（RFC 4180 引號、"" 跳脫）→ 欄位陣列 @param {string} line */
function parseCsvLine(line) {
  /** @type {string[]} */
  const out = [];
  let cell = "";
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (c === '"') {
        if (line[i + 1] === '"') { cell += '"'; i++; } else q = false;
      } else cell += c;
    } else if (c === '"') q = true;
    else if (c === ",") { out.push(cell); cell = ""; }
    else cell += c;
  }
  out.push(cell);
  return out;
}

/** OpenSky 的一列 → { m 廠牌, mo 型號, y 出廠年, o 擁有者 }；都沒有回 null @param {string[]} header @param {string[]} cells */
function metaFromRow(header, cells) {
  const g = (/** @type {string} */ k) => (cells[header.indexOf(k)] ?? "").trim();
  const y = g("built").match(/^(\d{4})/);
  const year = y && Number(y[1]) >= 1930 && Number(y[1]) <= 2100 ? Number(y[1]) : undefined;
  const m = (g("manufacturername") || g("manufacturericao")).slice(0, 60);
  const mo = g("model").slice(0, 60);
  const o = (g("owner") || g("operator")).slice(0, 80);
  if (!m && !mo && !year && !o) return null;
  return { ...(m ? { m } : {}), ...(mo ? { mo } : {}), ...(year ? { y: year } : {}), ...(o ? { o } : {}) };
}

/** 串流掃 OpenSky CSV，只取 wanted（小寫 icao24 的 Set）要的；回傳 { hex: meta | null }，沒找到的是 null @param {string} file @param {Set<string>} wanted */
async function scanAircraftDb(file, wanted) {
  /** @type {Record<string, any>} */
  const found = {};
  for (const h of wanted) found[h] = null;
  const rl = readline.createInterface({ input: fs.createReadStream(file, { encoding: "utf8" }), crlfDelay: Infinity });
  /** @type {string[] | null} */
  let header = null;
  let left = wanted.size;
  for await (const line of rl) {
    if (!header) {
      header = parseCsvLine(line.replace(/^﻿/, ""));
      continue;
    }
    const comma = line.indexOf(",");
    const hex = line.slice(1, comma - 1).toLowerCase(); // "aa3487" → aa3487（第一欄一定是被引號包住的 icao24）
    if (!wanted.has(hex) || found[hex]) continue;
    const meta = metaFromRow(header, parseCsvLine(line));
    if (meta) {
      found[hex] = meta;
      if (--left === 0) break;
    }
  }
  rl.close();
  return found;
}

// ── 組起來 ─────────────────────────────────────────────────────────

const readJson = (/** @type {string} */ f, /** @type {any} */ fallback) => {
  try {
    return JSON.parse(fs.readFileSync(f, "utf8"));
  } catch {
    return fallback;
  }
};
const writeJson = (/** @type {string} */ f, /** @type {any} */ v) => {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = `${f}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(v));
  fs.renameSync(tmp, f);
};

/**
 * 背景抓外部資料的小物件。refresh(now, hexes) 由輪詢呼叫（不等它）；board／metar／meta 是同步讀快取。永遠不丟例外。
 * @param {{ dir: string, log?: (m: string) => void, fetchImpl?: typeof fetch }} p
 */
function createEnricher({ dir, log, fetchImpl }) {
  const f = fetchImpl || fetch;
  const files = {
    board: path.join(dir, "radar-board.json"),
    metar: path.join(dir, "radar-metar.json"),
    meta: path.join(dir, "aircraft-meta.json"),
    db: path.join(dir, "opensky-aircraft.csv"),
  };
  const board = readJson(files.board, null) || { v: 1, days: {} };
  const metar = readJson(files.metar, null) || { v: 1, reports: [] };
  const meta = readJson(files.meta, null) || {};
  const next = { board: 0, metar: 0, meta: 0 };
  let busy = false;
  const warn = (/** @type {string} */ what, /** @type {any} */ e) => log && log(`RADAR enrich ${what} error: ${e && e.message ? e.message : e}`);

  const getJson = async (/** @type {string} */ u) => {
    const r = await f(u, { signal: AbortSignal.timeout(15_000) });
    if (!r.ok) throw new Error(`${u} ${r.status}`);
    return r.json();
  };

  async function refreshBoard(/** @type {number} */ now) {
    const rows = (await Promise.all(KHH_FILES.map(async ([name, dir2]) => parseBoardRows(await getJson(`${KHH_BASE}${name}.json`), dir2)))).flat();
    if (rows.length) {
      mergeBoard(board, twDate(now), rows);
      writeJson(files.board, board);
    }
  }

  async function refreshMetar(/** @type {number} */ now) {
    const hours = metar.reports.length ? 6 : 72;
    const r = await f(`${METAR_URL}&hours=${hours}`, { signal: AbortSignal.timeout(15_000) });
    if (!r.ok) throw new Error(`metar ${r.status}`);
    const byT = new Map(metar.reports.map((/** @type {any} */ x) => [x.t, x]));
    for (const l of (await r.text()).split("\n")) {
      const p = parseMetar(l, now);
      if (p && /^(METAR|SPECI) RCKH /.test(p.raw)) byT.set(p.t, p);
    }
    metar.reports = [...byT.values()].toSorted((a, b) => a.t - b.t).slice(-400);
    writeJson(files.metar, metar);
  }

  async function ensureDb(/** @type {number} */ now) {
    let st = null;
    try {
      st = fs.statSync(files.db);
    } catch {
      /* 還沒下載 */
    }
    if (st && now - st.mtimeMs < DB_MAX_AGE_MS) return true;
    const res = await f(AIRCRAFT_DB_URL, { signal: AbortSignal.timeout(10 * 60_000) });
    if (!res.ok || !res.body) throw new Error(`aircraft db ${res.status}`);
    const tmp = `${files.db}.${process.pid}.tmp`;
    await pipeline(Readable.fromWeb(/** @type {any} */ (res.body)), fs.createWriteStream(tmp));
    fs.renameSync(tmp, files.db);
    return true;
  }

  async function refreshMeta(/** @type {number} */ now, /** @type {Set<string>} */ hexes) {
    const want = new Set([...hexes].filter((h) => !meta[h] || (meta[h].miss && now - meta[h].at > 30 * 86400_000)));
    if (!want.size) return;
    await ensureDb(now);
    const found = await scanAircraftDb(files.db, want);
    for (const h of want) meta[h] = found[h] || { miss: 1, at: now };
    const keys = Object.keys(meta);
    if (keys.length > 40_000) for (const k of keys.slice(0, keys.length - 40_000)) delete meta[k];
    writeJson(files.meta, meta);
  }

  return {
    board,
    metarReports: () => metar.reports,
    /** icao24（小寫）→ { m, mo, y, o } 或 null */
    meta: (/** @type {string} */ hex) => (meta[hex] && !meta[hex].miss ? meta[hex] : null),
    /** 輪詢呼叫，不用 await；getHexes＝回傳最近看過的 icao24（小寫）的函式（要抓的時候才呼叫，不用每次輪詢都組一份） */
    refresh(/** @type {number} */ now, /** @type {() => Set<string>} */ getHexes) {
      if (busy) return;
      /** @type {[string, () => Promise<void>, number][]} */
      const jobs = [];
      if (now >= next.board) { next.board = now + BOARD_EVERY_MS; jobs.push(["board", () => refreshBoard(now), BOARD_EVERY_MS]); }
      if (now >= next.metar) { next.metar = now + METAR_EVERY_MS; jobs.push(["metar", () => refreshMetar(now), METAR_EVERY_MS]); }
      if (now >= next.meta) { next.meta = now + META_EVERY_MS; jobs.push(["meta", () => refreshMeta(now, getHexes()), META_EVERY_MS]); }
      if (!jobs.length) return;
      busy = true;
      void (async () => {
        for (const [name, run] of jobs) {
          try {
            await run();
          } catch (e) {
            warn(String(name), e);
            // 失敗時比較久再試一次（飛機資料庫下載失敗不要每 5 分鐘重抓 94 MB）
            next[/** @type {"board" | "metar" | "meta"} */ (name)] = now + (name === "meta" ? RETRY_MS : 2 * 60_000);
          }
        }
        busy = false;
      })();
    },
  };
}

module.exports = {
  parseBoardRows, mergeBoard, matchBoard, parseMetar, pickMetar, parseCsvLine, metaFromRow, scanAircraftDb, createEnricher,
  AIRCRAFT_DB_URL,
};
