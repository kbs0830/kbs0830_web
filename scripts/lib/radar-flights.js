// 自家雷達「每一架次」紀錄＋每小時匯出 CSV（2026-12-03，使用者：「幫我把我雷達的資料每小時更新做成一個完整一點的csv檔案」）。
//
// 為什麼要新記錄器：radar.js 只留「今天幾架不重複、每種航空公司幾架」的數字，radar-live.js 只留 20 分鐘的取樣——
// 一架飛機從頭到尾的首次／最後時間、高度範圍、最高地速、Squawk 都沒有被存下來，所以在 radar.js 的輪詢（每 2 秒一次）旁邊加一個記錄器。
//
// 流程：
//   1. recordFlights(state, sample, now)：每次輪詢呼叫。一架飛機「連續被收到」算一個架次（超過 SESSION_GAP_MS 沒收到就收尾，再出現是新的一筆）；
//      架次在台灣時間整點切開（跨小時的飛機會變成兩列，每列各屬於一個小時，彙總才不會算錯）。
//   2. exportPending(...)：每小時整點後把「上一小時」寫進 data/radar-csv/YYYY-MM-DD-flights.csv 跟 …-hourly.csv（附加）。
//      state.exportedThrough 記到哪個小時，重啟或漏跑時從那裡一個小時一個小時補上；再加一道「檔案裡已經有就不寫」，寫完檔案、還沒存狀態就當機也不會重複。
//   3. 狀態存在 data/radar-sessions.json（只在 server.js 的輪詢裡讀寫），檔案保留 KEEP_DAYS 天。
//
// ⚠️ 隱私：這份是「站長後台」版，有 ICAO 位址、起降地、最低高度——只放在 data/（不進 git），只有 /admin 的下載 API 讀得到。
//   不存經緯度、距離、方位、涵蓋範圍（這個模組根本不碰座標）。公開版要拿掉哪些欄位見 PUBLIC_COLUMNS 的註解。

const fs = require("node:fs");
const path = require("node:path");
const { twDate, twHour } = require("./tw-time");

const SESSION_GAP_MS = 5 * 60_000; // 超過 5 分鐘沒收到同一架，算下一個架次（aircraft.json 本身也只留 5 分鐘）
const PRESENT_SECONDS = 60; // 跟 radar.js 的 RECENT_SECONDS 一樣：seen ≤ 60 秒才算「現在在天上」
const FRESH_SECONDS = 5; // 這次輪詢才剛收到訊息（輪詢間隔 2 秒）的才計入「被收到幾次」
const KEEP_DAYS = 90;
const MAX_CATCH_UP_HOURS = 72;
const MAX_SQUAWKS = 4;
const OPEN_MAX = 400; // 異常保護：同時開著的架次不會超過這個數

const BOM = "﻿";
const EOL = "\r\n"; // RFC 4180

const FLIGHT_COLUMNS = [
  "first_seen", "last_seen", "duration_s", "icao24", "callsign", "registration", "aircraft_type",
  "airline_icao", "airline_name", "operator", "origin_iata", "destination_iata", "origin_icao", "destination_icao",
  "max_alt_ft", "min_alt_ft", "max_gs_kt", "reports", "squawk",
];
const HOURLY_COLUMNS = [
  "hour_start", "aircraft", "sessions", "commercial_aircraft", "peak_concurrent",
  "max_alt_ft", "min_alt_ft", "max_gs_kt", "airlines", "types", "uptime_pct", "polls",
];

// 每日歷史（2026-12-03）：radar.json 的每日統計（11/21 起）匯出成一個檔 data/radar-csv/daily-history.csv，一天一列、舊到新。
// 全是彙總數字（不重複幾架、同時最多幾架、航空公司／機型架數、每小時同時最多），沒有座標、距離、ICAO 位址、起降地、秒級時間，站長版跟公開版相同。
const DAILY_HISTORY_FILE = "daily-history.csv";
const DAILY_COLUMNS = [
  "date", "unique_aircraft", "peak_concurrent", "uptime_pct", "polls", "airlines", "types", "top_airline", "top_type",
  ...Array.from({ length: 24 }, (_, h) => `hour_peak_${String(h).padStart(2, "0")}`),
];

// 公開版（還沒做，欄位設計給站長決定）：拿掉 icao24（能對照公開航跡）、origin_*／destination_*（航線交會處＝接收器位置，radar.js 的既有規則）、
// min_alt_ft（低空還收得到＝離接收器近／視野範圍）、reports（涵蓋密度）、squawk，時間改成只到分鐘或整點。
const PUBLIC_COLUMNS = {
  flights: ["first_seen", "last_seen", "callsign", "aircraft_type", "airline_icao", "airline_name", "max_alt_ft", "max_gs_kt"],
  hourly: ["hour_start", "aircraft", "commercial_aircraft", "peak_concurrent", "max_alt_ft", "max_gs_kt", "airlines", "types", "uptime_pct"],
  daily: DAILY_COLUMNS,
};

const pad = (n) => String(n).padStart(2, "0");
const hourKey = (/** @type {number} */ ms) => `${twDate(ms)}T${pad(twHour(ms))}`;
const hourStartMs = (/** @type {string} */ key) => Date.parse(`${key}:00:00+08:00`);
/** 台灣時間 ISO（YYYY-MM-DDTHH:mm:ss+08:00） */
const twIso = (/** @type {number} */ ms) => `${new Date(ms + 8 * 3600_000).toISOString().slice(0, 19)}+08:00`;

function emptyState() {
  return { v: 1, open: {}, done: [], hours: {}, exportedThrough: null };
}

/** 讀狀態檔；不存在回空的，壞掉也回空的（最多漏掉還沒寫出去的那一小時） */
function loadState(file) {
  try {
    const s = JSON.parse(fs.readFileSync(file, "utf8"));
    if (s && s.v === 1 && s.open && Array.isArray(s.done) && s.hours) return s;
  } catch {
    /* 沒有檔案或壞了 */
  }
  return emptyState();
}

function saveState(file, state) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(state));
  fs.renameSync(tmp, file);
}

const cleanCode = (v, re) => {
  const s = String(v ?? "").trim().toUpperCase();
  return re.test(s) ? s : "";
};

/**
 * 一次輪詢併進架次紀錄。sample 跟 radar.js 的 pollRadar 一樣：{ reachable, rxConnected, shutdown, aircraft: [{ hex, flight, seen, alt, speed, squawk }] }。
 * 就地修改並回傳 state（呼叫端是單一 process 的輪詢）。
 * @param {any} state @param {any} sample @param {number} now
 */
function recordFlights(state, sample, now) {
  const hk = hourKey(now);
  const ok = Boolean(sample && sample.reachable && sample.rxConnected && !sample.shutdown);
  const current = ok ? (sample.aircraft || []).filter((a) => a && a.hex && (a.seen ?? 0) <= PRESENT_SECONDS) : [];

  const h = (state.hours[hk] = state.hours[hk] || { polls: 0, ok: 0, peak: 0 });
  h.polls++;
  if (ok) h.ok++;
  h.peak = Math.max(h.peak, current.length);

  // 1. 換小時、或太久沒再收到的：收尾（進 done）
  for (const [hex, s] of Object.entries(state.open)) {
    if (s.hour !== hk || now - s.last > SESSION_GAP_MS) {
      state.done.push(s);
      delete state.open[hex];
    }
  }

  // 2. 這次收到的併進去
  const hourStart = hourStartMs(hk);
  for (const a of current) {
    if (Object.keys(state.open).length >= OPEN_MAX && !state.open[String(a.hex).toLowerCase()]) break;
    const hex = String(a.hex).toLowerCase();
    const seenMs = Math.round((a.seen ?? 0) * 1000);
    const last = now - seenMs;
    let s = state.open[hex];
    if (s && last - s.last > SESSION_GAP_MS) {
      // 同一個識別碼隔很久又收到（輪詢中斷之類）：前一筆收尾，開新的
      state.done.push(s);
      delete state.open[hex];
      s = undefined;
    }
    if (!s) {
      s = state.open[hex] = { hex, hour: hk, first: Math.max(last, hourStart), last: Math.max(last, hourStart), flight: "", squawks: [], altMin: null, altMax: null, gsMax: null, reports: 0 };
    }
    s.last = Math.max(s.last, last);
    const flight = cleanCode(a.flight, /^[A-Z0-9]{2,8}$/);
    if (flight) s.flight = flight;
    const sq = cleanCode(a.squawk, /^[0-7]{4}$/);
    if (sq && !s.squawks.includes(sq) && s.squawks.length < MAX_SQUAWKS) s.squawks.push(sq);
    const alt = a.alt === "ground" ? 0 : typeof a.alt === "number" && Number.isFinite(a.alt) ? Math.round(a.alt) : null;
    if (alt !== null) {
      s.altMin = s.altMin === null ? alt : Math.min(s.altMin, alt);
      s.altMax = s.altMax === null ? alt : Math.max(s.altMax, alt);
    }
    const gs = typeof a.speed === "number" && Number.isFinite(a.speed) && a.speed >= 0 && a.speed < 1500 ? Math.round(a.speed) : null;
    if (gs !== null) s.gsMax = s.gsMax === null ? gs : Math.max(s.gsMax, gs);
    if ((a.seen ?? 0) <= FRESH_SECONDS) s.reports++;
  }
  return state;
}

/** CSV 一格：含逗號、雙引號、換行的包雙引號並把 " 變成 ""（RFC 4180）；以 = + - @ 開頭的文字前面補 '（Excel 公式注入） */
function csvCell(v) {
  if (v === null || v === undefined) return "";
  let s = typeof v === "number" ? (Number.isFinite(v) ? String(v) : "") : String(v);
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}
const csvLine = (/** @type {unknown[]} */ cells) => cells.map(csvCell).join(",") + EOL;

/** 一個架次 → 一列（補上機型、註冊號、航線）。types／routes 是 data/aircraft-types.json、data/flight-routes.json 的內容 */
function flightRow(s, types, routes) {
  const t = (types && types[s.hex]) || null;
  const r = s.flight && routes ? routes[s.flight] : null;
  const route = r && !r.miss ? r : null;
  const { AIRLINE_NAMES, airlineOf } = require("./radar"); // 延後載入：radar.js 在輪詢裡會 require 這支，頂端互相 require 會循環
  const airline = airlineOf(s.flight);
  return {
    first_seen: twIso(s.first),
    last_seen: twIso(s.last),
    duration_s: Math.max(0, Math.round((s.last - s.first) / 1000)),
    icao24: s.hex.toUpperCase(),
    callsign: s.flight,
    registration: (t && t.r) || "",
    aircraft_type: (t && t.t) || "",
    airline_icao: airline || "",
    airline_name: (airline && AIRLINE_NAMES[airline]) || "",
    operator: (t && t.o) || "",
    origin_iata: (route && route.o && route.o.i) || "",
    destination_iata: (route && route.d && route.d.i) || "",
    origin_icao: (route && route.o && route.o.c) || "",
    destination_icao: (route && route.d && route.d.c) || "",
    max_alt_ft: s.altMax,
    min_alt_ft: s.altMin,
    max_gs_kt: s.gsMax,
    reports: s.reports,
    squawk: s.squawks.join(" "),
  };
}

const countText = (/** @type {Record<string, number>} */ m) =>
  Object.entries(m)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([k, n]) => `${k}:${n}`)
    .join(" ");

/** 一小時的彙總列。rows＝這個小時的 flightRow 們，stat＝state.hours[hk]（沒有＝這小時沒在跑） */
function hourlyRow(hk, rows, stat) {
  const hexes = new Set(rows.map((r) => r.icao24));
  const commercial = new Set();
  /** @type {Record<string, Set<string>>} */
  const airlines = {};
  /** @type {Record<string, Set<string>>} */
  const typeSets = {};
  for (const r of rows) {
    if (r.airline_icao) {
      commercial.add(r.icao24);
      (airlines[r.airline_icao] = airlines[r.airline_icao] || new Set()).add(r.icao24);
    }
    if (r.aircraft_type) (typeSets[r.aircraft_type] = typeSets[r.aircraft_type] || new Set()).add(r.icao24);
  }
  const sizes = (/** @type {Record<string, Set<string>>} */ m) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v.size]));
  const nums = (/** @type {string} */ k) => rows.map((r) => r[k]).filter((x) => typeof x === "number");
  return {
    hour_start: twIso(hourStartMs(hk)),
    aircraft: hexes.size,
    sessions: rows.length,
    commercial_aircraft: commercial.size,
    peak_concurrent: stat ? stat.peak : "",
    max_alt_ft: nums("max_alt_ft").length ? Math.max(...nums("max_alt_ft")) : "",
    min_alt_ft: nums("min_alt_ft").length ? Math.min(...nums("min_alt_ft")) : "",
    max_gs_kt: nums("max_gs_kt").length ? Math.max(...nums("max_gs_kt")) : "",
    airlines: countText(sizes(airlines)),
    types: countText(sizes(typeSets)),
    uptime_pct: stat && stat.polls ? Math.round((stat.ok / stat.polls) * 1000) / 10 : "",
    polls: stat ? stat.polls : 0,
  };
}

const rowCells = (/** @type {string[]} */ cols, /** @type {any} */ row) => cols.map((c) => row[c]);

/** 附加到檔案（新檔先寫 BOM＋表頭）。開頭 keyFields 格跟檔案裡已有的列一樣的不寫（防重複），回傳實際寫了幾列 */
function appendRows(file, cols, rows, keyFields) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  /** @type {Set<string>} */
  const existing = new Set();
  let exists = false;
  try {
    const text = fs.readFileSync(file, "utf8");
    exists = text.length > 0;
    for (const line of text.split(EOL).slice(1)) if (line) existing.add(line.split(",").slice(0, keyFields).join(","));
  } catch {
    /* 還沒有檔案 */
  }
  const fresh = rows.filter((r) => !existing.has(rowCells(cols, r).slice(0, keyFields).map(csvCell).join(",")));
  if (!fresh.length) return 0;
  let out = exists ? "" : BOM + csvLine(cols);
  for (const r of fresh) out += csvLine(rowCells(cols, r));
  fs.appendFileSync(file, out);
  return fresh.length;
}

// 架次用「首次時間＋ICAO 位址」（前兩格）當身分，彙總用「整點時間」（第一格）；這幾格都不含逗號、引號
const FLIGHT_KEY_FIELDS = 2;
const HOURLY_KEY_FIELDS = 1;

/** 刪掉 KEEP_DAYS 天以前的檔（檔名開頭是日期） */
function pruneOld(dir, now) {
  const cutoff = twDate(now - KEEP_DAYS * 86400_000);
  let n = 0;
  try {
    for (const f of fs.readdirSync(dir)) {
      const m = f.match(/^(\d{4}-\d{2}-\d{2})-(flights|hourly)\.csv$/);
      if (m && m[1] < cutoff) {
        fs.unlinkSync(path.join(dir, f));
        n++;
      }
    }
  } catch {
    /* 資料夾還沒建立 */
  }
  return n;
}

/**
 * 該寫出去的小時（exportedThrough 的下一小時，到「上一小時」為止）都寫掉。
 * 先要呼叫過 recordFlights（它會把換了小時的架次收尾進 done）。回傳 { hours: 寫了哪些小時, flights: 列數 }。
 * @param {{ state: any, dir: string, now: number, types?: any, routes?: any }} p
 */
function exportPending({ state, dir, now, types, routes }) {
  const prevKey = hourKey(now - 3600_000);
  const out = { hours: /** @type {string[]} */ ([]), flights: 0 };
  if (state.exportedThrough && state.exportedThrough >= prevKey) return out;

  // 起點：上次寫到的下一小時；沒有紀錄就從最早有資料的小時（最多補 MAX_CATCH_UP_HOURS 小時）
  let startMs;
  if (state.exportedThrough) startMs = hourStartMs(state.exportedThrough) + 3600_000;
  else {
    const keys = [...Object.keys(state.hours), ...state.done.map((s) => s.hour)].filter((k) => k <= prevKey).toSorted((a, b) => a.localeCompare(b));
    startMs = hourStartMs(keys[0] || prevKey);
  }
  startMs = Math.max(startMs, hourStartMs(prevKey) - (MAX_CATCH_UP_HOURS - 1) * 3600_000);

  for (let ms = startMs; hourKey(ms) <= prevKey; ms += 3600_000) {
    const hk = hourKey(ms);
    const day = hk.slice(0, 10);
    const sessions = state.done.filter((s) => s.hour === hk).sort((a, b) => a.first - b.first || a.hex.localeCompare(b.hex));
    const rows = sessions.map((s) => flightRow(s, types, routes));
    out.flights += appendRows(path.join(dir, `${day}-flights.csv`), FLIGHT_COLUMNS, rows, FLIGHT_KEY_FIELDS);
    appendRows(path.join(dir, `${day}-hourly.csv`), HOURLY_COLUMNS, [hourlyRow(hk, rows, state.hours[hk])], HOURLY_KEY_FIELDS);
    out.hours.push(hk);
    // 這一小時的資料已經寫出去：從狀態拿掉，並先記下進度（下一小時寫失敗時不會重寫這一小時）
    state.done = state.done.filter((s) => s.hour !== hk);
    delete state.hours[hk];
    state.exportedThrough = hk;
  }
  // 很久以前殘留的（例如補漏上限之外的）一併丟掉
  for (const k of Object.keys(state.hours)) if (k <= prevKey) delete state.hours[k];
  state.done = state.done.filter((s) => s.hour > prevKey);
  pruneOld(dir, now);
  return out;
}

/** radar.json 的一天（days[date]）→ 每日歷史的一列 */
function dailyRow(date, d) {
  const polls = Number(d.polls) || 0;
  const airlines = countText(d.airlines || {});
  const types = countText(d.types || {});
  const row = {
    date,
    unique_aircraft: d.unique ?? "",
    peak_concurrent: d.peak ?? "",
    uptime_pct: polls ? Math.round(((Number(d.online) || 0) / polls) * 1000) / 10 : "",
    polls,
    airlines,
    types,
    top_airline: airlines.split(" ")[0]?.split(":")[0] || "",
    top_type: types.split(" ")[0]?.split(":")[0] || "",
  };
  const hp = Array.isArray(d.hourPeak) ? d.hourPeak : [];
  for (let h = 0; h < 24; h++) row[`hour_peak_${pad(h)}`] = typeof hp[h] === "number" ? hp[h] : "";
  return row;
}

/**
 * 把 radar.json 裡「已經結束的日子」（早於今天）補進 daily-history.csv：檔案裡最後一天之後的才寫，所以第一次跑＝回填全部、之後每天補昨天，
 * 重複呼叫不重複；radar.json 之後刪掉舊日子，檔案也不受影響（只附加）。radarFile 讀不到／壞掉就不動。回傳寫了幾列。
 * @param {{ radarFile: string, dir: string, now: number }} p
 */
function appendDailyHistory({ radarFile, dir, now }) {
  let days;
  try {
    days = JSON.parse(fs.readFileSync(radarFile, "utf8")).days;
  } catch {
    return 0;
  }
  if (!days || typeof days !== "object") return 0;
  const file = path.join(dir, DAILY_HISTORY_FILE);
  let last = "";
  try {
    for (const line of fs.readFileSync(file, "utf8").split(EOL).slice(1)) if (line) last = line.split(",")[0] > last ? line.split(",")[0] : last;
  } catch {
    /* 還沒有檔案 */
  }
  const today = twDate(now);
  const fresh = Object.keys(days)
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && d < today && d > last)
    .toSorted((a, b) => a.localeCompare(b))
    .map((d) => dailyRow(d, days[d] || {}));
  return appendRows(file, DAILY_COLUMNS, fresh, 1);
}

/** 每日歷史檔的資訊（沒有檔案回 null） */
function dailyHistoryInfo(dir) {
  try {
    const st = fs.statSync(path.join(dir, DAILY_HISTORY_FILE));
    return { name: DAILY_HISTORY_FILE, bytes: st.size, mtimeMs: st.mtimeMs };
  } catch {
    return null;
  }
}

/** 後台列檔案用：dir 底下符合命名的檔案，新的在前 */
function listFiles(dir) {
  try {
    return fs
      .readdirSync(dir)
      .map((name) => {
        const m = name.match(/^(\d{4}-\d{2}-\d{2})-(flights|hourly)\.csv$/);
        if (!m) return null;
        const st = fs.statSync(path.join(dir, name));
        return { name, date: m[1], kind: m[2], bytes: st.size, mtimeMs: st.mtimeMs };
      })
      .filter(Boolean)
      .sort((a, b) => b.date.localeCompare(a.date) || a.kind.localeCompare(b.kind));
  } catch {
    return [];
  }
}

/**
 * server.js 的輪詢呼叫：載入狀態、回傳 { onSample, flush }。
 * onSample(sample, now, types, routes) 每次輪詢呼叫；每 SAVE_EVERY 次存一次狀態，整點後匯出並馬上存。永遠不丟例外。
 * @param {{ file: string, dir: string, log?: (m: string) => void, radarFile?: string }} p
 */
function createFlightRecorder({ file, dir, log, radarFile }) {
  const SAVE_EVERY = 10; // 2 秒一次 → 約 20 秒存一次；當機最多少 20 秒的架次細節
  const state = loadState(file);
  let n = 0;
  let nextExportTry = 0;
  let nextDailyTry = 0;
  return {
    state,
    onSample(/** @type {any} */ sample, /** @type {number} */ now, /** @type {any} */ types, /** @type {any} */ routes) {
      try {
        recordFlights(state, sample, now);
        let dirty = ++n % SAVE_EVERY === 0;
        if (now >= nextExportTry && !(state.exportedThrough && state.exportedThrough >= hourKey(now - 3600_000))) {
          nextExportTry = now + 60_000; // 失敗時一分鐘後再試，不要每 2 秒重來
          const r = exportPending({ state, dir, now, types, routes });
          if (log && r.hours.length) log(`RADAR csv: exported ${r.hours.join(", ")}（${r.flights} flights → ${dir}）`);
          dirty = true;
        }
        // 每日歷史：第一次（含重啟）回填、之後換日補昨天；10 分鐘看一次就夠，失敗不影響上面的小時匯出
        if (radarFile && now >= nextDailyTry) {
          nextDailyTry = now + 600_000;
          try {
            const n2 = appendDailyHistory({ radarFile, dir, now });
            if (log && n2) log(`RADAR csv: daily-history +${n2} 天`);
          } catch (e) {
            if (log) log(`RADAR daily-history error: ${e && /** @type {any} */ (e).message ? /** @type {any} */ (e).message : e}`);
          }
        }
        if (dirty) saveState(file, state);
      } catch (e) {
        if (log) log(`RADAR csv error: ${e && /** @type {any} */ (e).message ? /** @type {any} */ (e).message : e}`);
      }
    },
  };
}

module.exports = {
  FLIGHT_COLUMNS, HOURLY_COLUMNS, DAILY_COLUMNS, DAILY_HISTORY_FILE, PUBLIC_COLUMNS, dailyRow, appendDailyHistory, dailyHistoryInfo, KEEP_DAYS, SESSION_GAP_MS,
  hourKey, twIso, csvCell, csvLine, emptyState, loadState, saveState, recordFlights, flightRow, hourlyRow, exportPending, listFiles, createFlightRecorder,
};
