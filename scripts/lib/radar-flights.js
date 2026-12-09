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
//   架次檔（flights／hourly）不存經緯度、距離、方位、涵蓋範圍。公開版要拿掉哪些欄位見 PUBLIC_COLUMNS 的註解。
//   2026-12-03 擴充：欄位加在後面（飛行階段、跑道、爬升率、機型資料庫、小港看板、METAR；規則在 radar-phase.js、外部資料在 radar-enrich.js）；
//   另有「航跡點檔」YYYY-MM-DD-tracks.csv（每次輪詢每架一列，**有經緯度**）——只給站長後台，絕對不進 PUBLIC_COLUMNS／nkust 的檔名白名單
//   （大量位置點會畫出接收涵蓋範圍、推出接收器在使用者家的位置）。

const fs = require("node:fs");
const path = require("node:path");
const { twDate, twHour } = require("./tw-time");
const { classifyPhase, inferRunway, khhOperation, emergencyOf, meanHeading, LOW_ALT_FT } = require("./radar-phase");
const { matchBoard, pickMetar } = require("./radar-enrich");

const SESSION_GAP_MS = 5 * 60_000; // 超過 5 分鐘沒收到同一架，算下一個架次（aircraft.json 本身也只留 5 分鐘）
const PRESENT_SECONDS = 60; // 跟 radar.js 的 RECENT_SECONDS 一樣：seen ≤ 60 秒才算「現在在天上」
const FRESH_SECONDS = 5; // 這次輪詢才剛收到訊息（輪詢間隔 2 秒）的才計入「被收到幾次」
const KEEP_DAYS = 90;
const TRACK_KEEP_DAYS = 30; // 航跡點檔大很多（每次輪詢每架一列），只留 30 天
const MAX_CATCH_UP_HOURS = 72;
const MAX_SQUAWKS = 4;
const OPEN_MAX = 400; // 異常保護：同時開著的架次不會超過這個數

const BOM = "﻿";
const EOL = "\r\n"; // RFC 4180

const FLIGHT_COLUMNS = [
  "first_seen", "last_seen", "duration_s", "icao24", "callsign", "registration", "aircraft_type",
  "airline_icao", "airline_name", "operator", "origin_iata", "destination_iata", "origin_icao", "destination_icao",
  "max_alt_ft", "min_alt_ft", "max_gs_kt", "reports", "squawk",
  // ── 2026-12-03 擴充（加在後面；舊檔的舊列這幾欄是空的）──
  "vert_rate_max_fpm", "vert_rate_min_fpm", "track_deg", "first_alt_ft", "last_alt_ft",
  "phase", "khh_op", "runway", "emergency", "category",
  "manufacturer", "model", "built_year", "aircraft_age_y", "owner",
  "flight_no", "scheduled_time", "actual_time", "delay_min",
];
const HOURLY_COLUMNS = [
  "hour_start", "aircraft", "sessions", "commercial_aircraft", "peak_concurrent",
  "max_alt_ft", "min_alt_ft", "max_gs_kt", "airlines", "types", "uptime_pct", "polls",
  "khh_arrivals", "khh_departures", "wind_dir", "wind_kt", "visibility_m", "temp_c", "qnh", "metar_raw",
];
// 航跡點檔（站長後台限定）：每次輪詢、每架有位置的飛機一列
const TRACK_COLUMNS = ["time", "icao24", "callsign", "lat", "lon", "alt_ft", "gs_kt", "track_deg", "vert_rate_fpm", "squawk"];

// 每日歷史（2026-12-03）：radar.json 的每日統計（11/21 起）匯出成一個檔 data/radar-csv/daily-history.csv，一天一列、舊到新。
// 全是彙總數字（不重複幾架、同時最多幾架、航空公司／機型架數、每小時同時最多），沒有座標、距離、ICAO 位址、起降地、秒級時間，站長版跟公開版相同。
const DAILY_HISTORY_FILE = "daily-history.csv";
const DAILY_COLUMNS = [
  "date", "unique_aircraft", "peak_concurrent", "uptime_pct", "polls", "airlines", "types", "top_airline", "top_type",
  ...Array.from({ length: 24 }, (_, h) => `hour_peak_${String(h).padStart(2, "0")}`),
];

// 公開版（nkust 帳號；features/radar-data/lib/public-csv.ts 下載時從完整檔即時轉出，只留這裡的欄位）。
// 拿掉：icao24（能對照公開航跡）、origin_*／destination_*（航線交會處＝接收器位置）、min_alt_ft／first_alt_ft／last_alt_ft（低空還收得到＝離接收器近）、
// reports（涵蓋密度）、squawk、vert_rate_*／track_deg（逐架次的飛行軌跡細節）、registration／owner（能對回單一飛機與個人）、航跡點檔（有座標），時間只到分鐘。
// 給：階段、小港起降、跑道、緊急代碼、emitter category、機型資料庫（廠牌／型號／出廠年／機齡）、時刻表（班號／表定／實際／延誤，小港官方公開資料）、METAR（官方公開氣象）。
const PUBLIC_COLUMNS = {
  flights: [
    "first_seen", "last_seen", "callsign", "aircraft_type", "airline_icao", "airline_name", "max_alt_ft", "max_gs_kt",
    "phase", "khh_op", "runway", "emergency", "category", "manufacturer", "model", "built_year", "aircraft_age_y",
    "flight_no", "scheduled_time", "actual_time", "delay_min",
  ],
  hourly: [
    "hour_start", "aircraft", "commercial_aircraft", "peak_concurrent", "max_alt_ft", "max_gs_kt", "airlines", "types", "uptime_pct",
    "khh_arrivals", "khh_departures", "wind_dir", "wind_kt", "visibility_m", "temp_c", "qnh", "metar_raw",
  ],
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
    s.emerg = s.emerg || []; // 重啟前存下的舊架次沒有新欄位：用到才補
    s.last = Math.max(s.last, last);
    const flight = cleanCode(a.flight, /^[A-Z0-9]{2,8}$/);
    if (flight) s.flight = flight;
    const sq = cleanCode(a.squawk, /^[0-7]{4}$/);
    if (sq && !s.squawks.includes(sq) && s.squawks.length < MAX_SQUAWKS) s.squawks.push(sq);
    const alt = a.alt === "ground" ? 0 : typeof a.alt === "number" && Number.isFinite(a.alt) ? Math.round(a.alt) : null;
    if (sq && (sq === "7500" || sq === "7600" || sq === "7700") && !s.emerg.includes(sq)) s.emerg.push(sq); // squawks 只留 4 個，緊急代碼另外記
    if (alt !== null) {
      s.altMin = s.altMin === null ? alt : Math.min(s.altMin, alt);
      s.altMax = s.altMax === null ? alt : Math.max(s.altMax, alt);
      if (s.alt0 === undefined || s.alt0 === null) s.alt0 = alt;
      s.alt1 = alt;
      if (a.alt === "ground") s.ground = true;
    }
    const gs = typeof a.speed === "number" && Number.isFinite(a.speed) && a.speed >= 0 && a.speed < 1500 ? Math.round(a.speed) : null;
    if (gs !== null) s.gsMax = s.gsMax === null ? gs : Math.max(s.gsMax, gs);
    // 垂直速率（ft/min）、航向（環狀平均用單位向量和）、低空航向（推跑道用）、emitter category
    const vr = typeof a.vert_rate === "number" && Number.isFinite(a.vert_rate) && Math.abs(a.vert_rate) < 10000 ? Math.round(a.vert_rate) : null;
    if (vr !== null) {
      s.vrMax = s.vrMax === undefined || s.vrMax === null ? vr : Math.max(s.vrMax, vr);
      s.vrMin = s.vrMin === undefined || s.vrMin === null ? vr : Math.min(s.vrMin, vr);
    }
    const trk = typeof a.track === "number" && Number.isFinite(a.track) && a.track >= 0 && a.track <= 360 ? a.track : null;
    if (trk !== null && (gs === null || gs >= 40)) {
      const x = Math.sin((trk * Math.PI) / 180);
      const y = Math.cos((trk * Math.PI) / 180);
      s.trkX = (s.trkX ?? 0) + x; s.trkY = (s.trkY ?? 0) + y; s.trkN = (s.trkN ?? 0) + 1;
      if (alt !== null && alt <= LOW_ALT_FT) { s.lowX = (s.lowX ?? 0) + x; s.lowY = (s.lowY ?? 0) + y; s.lowN = (s.lowN ?? 0) + 1; }
    }
    const cat = cleanCode(a.category, /^[A-D][0-7]$/);
    if (cat) s.cat = cat;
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

/**
 * 一個架次 → 一列（補上機型、註冊號、航線、飛行階段、機型資料庫、小港看板）。types／routes 是 data/aircraft-types.json、data/flight-routes.json 的內容，
 * enrich＝{ meta(hex), board }（radar-enrich.js 的快取，沒有就那幾欄留空）
 * @param {any} s @param {any} types @param {any} routes @param {{ meta?: (hex: string) => any, board?: any } | null} [enrich]
 */
function flightRow(s, types, routes, enrich) {
  const t = (types && types[s.hex]) || null;
  const r = s.flight && routes ? routes[s.flight] : null;
  const route = r && !r.miss ? r : null;
  const { AIRLINE_NAMES, airlineOf } = require("./radar"); // 延後載入：radar.js 在輪詢裡會 require 這支，頂端互相 require 會循環
  const airline = airlineOf(s.flight);
  const phase = classifyPhase(s);
  const runway = inferRunway(s, phase);
  const khhOp = khhOperation(s, phase, runway, route ? { o: route.o && route.o.c, d: route.d && route.d.c } : null);
  const meta = (enrich && enrich.meta && enrich.meta(s.hex)) || null;
  const board = enrich && enrich.board && s.flight ? matchBoard(enrich.board, s.flight, khhOp, Math.round((s.first + s.last) / 2)) : null;
  const builtYear = meta && meta.y ? meta.y : "";
  const avgTrack = meanHeading(s.trkX ?? 0, s.trkY ?? 0, s.trkN ?? 0);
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
    vert_rate_max_fpm: s.vrMax ?? "",
    vert_rate_min_fpm: s.vrMin ?? "",
    track_deg: avgTrack ?? "",
    first_alt_ft: s.alt0 ?? "",
    last_alt_ft: s.alt1 ?? "",
    phase,
    khh_op: khhOp,
    runway,
    emergency: emergencyOf(s.emerg || []),
    category: s.cat || "",
    // 廠牌／型號：OpenSky 資料庫優先，沒有就用 adsbdb（aircraft-types.json 的 m／n）
    manufacturer: (meta && meta.m) || (t && t.m) || "",
    model: (meta && meta.mo) || (t && t.n) || "",
    built_year: builtYear,
    aircraft_age_y: builtYear ? Math.max(0, Number(twIso(s.first).slice(0, 4)) - builtYear) : "",
    owner: (meta && meta.o) || (t && t.o) || "",
    flight_no: board ? board.flight_no : "",
    scheduled_time: board ? board.scheduled_time : "",
    actual_time: board ? board.actual_time : "",
    delay_min: board && board.delay_min !== null ? board.delay_min : "",
  };
}

const countText = (/** @type {Record<string, number>} */ m) =>
  Object.entries(m)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([k, n]) => `${k}:${n}`)
    .join(" ");

/** 一小時的彙總列。rows＝這個小時的 flightRow 們，stat＝state.hours[hk]（沒有＝這小時沒在跑），metar＝pickMetar 挑的那份（沒有留空） */
function hourlyRow(hk, rows, stat, metar) {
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
    khh_arrivals: new Set(rows.filter((r) => r.khh_op === "arrival").map((r) => r.icao24)).size,
    khh_departures: new Set(rows.filter((r) => r.khh_op === "departure").map((r) => r.icao24)).size,
    wind_dir: metar ? (metar.wind_dir ?? "") : "",
    wind_kt: metar ? (metar.wind_kt ?? "") : "",
    visibility_m: metar ? (metar.visibility_m ?? "") : "",
    temp_c: metar ? (metar.temp_c ?? "") : "",
    qnh: metar ? (metar.qnh ?? "") : "",
    metar_raw: metar ? metar.raw : "",
  };
}

const rowCells = (/** @type {string[]} */ cols, /** @type {any} */ row) => cols.map((c) => row[c]);

/**
 * 檔案的表頭是現在欄位的「前半段」（舊版寫的、之後加了欄位）：就地補上新表頭、舊列補空欄，不然新列欄位數會比表頭多。
 * 只會碰到「還在附加的當天檔案」（過去幾天的檔案不再有人附加，維持舊樣子；讀檔端自己處理新舊欄位數不同）。
 * @param {string} file @param {string[]} cols @param {string} text
 */
function upgradeHeader(file, cols, text) {
  const eol = text.indexOf(EOL);
  if (eol < 0) return text;
  const old = text.slice(text.startsWith(BOM) ? 1 : 0, eol).split(",");
  if (old.length >= cols.length || !old.every((c, i) => c === cols[i])) return text;
  const pad = ",".repeat(cols.length - old.length);
  const body = text.slice(eol + EOL.length).split(EOL).map((l) => (l ? l + pad : l)).join(EOL);
  const out = BOM + csvLine(cols) + body;
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, out);
  fs.renameSync(tmp, file);
  return out;
}

/** 附加到檔案（新檔先寫 BOM＋表頭）。開頭 keyFields 格跟檔案裡已有的列一樣的不寫（防重複），回傳實際寫了幾列 */
function appendRows(file, cols, rows, keyFields) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  /** @type {Set<string>} */
  const existing = new Set();
  let exists = false;
  try {
    let text = fs.readFileSync(file, "utf8");
    text = upgradeHeader(file, cols, text);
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
  const trackCutoff = twDate(now - TRACK_KEEP_DAYS * 86400_000);
  let n = 0;
  try {
    for (const f of fs.readdirSync(dir)) {
      const m = f.match(/^(\d{4}-\d{2}-\d{2})-(flights|hourly|tracks)\.csv$/);
      if (m && m[1] < (m[2] === "tracks" ? trackCutoff : cutoff)) {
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
 * @param {{ state: any, dir: string, now: number, types?: any, routes?: any, enrich?: any }} p enrich＝{ meta, board, metarReports }（radar-enrich.js 的快取；沒給就沒有外部資料欄位）
 */
function exportPending({ state, dir, now, types, routes, enrich }) {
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
    const rows = sessions.map((s) => flightRow(s, types, routes, enrich));
    out.flights += appendRows(path.join(dir, `${day}-flights.csv`), FLIGHT_COLUMNS, rows, FLIGHT_KEY_FIELDS);
    appendRows(path.join(dir, `${day}-hourly.csv`), HOURLY_COLUMNS, [hourlyRow(hk, rows, state.hours[hk], enrich && enrich.metarReports ? pickMetar(enrich.metarReports(), ms) : null)], HOURLY_KEY_FIELDS);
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

/**
 * 航跡點檔（站長後台限定）：這次輪詢裡「位置剛更新過」的每架飛機寫一列到 YYYY-MM-DD-tracks.csv（台灣時間的日期）。
 * 時間用位置的時間（輪詢時間 − seen_pos），同一架的同一個位置不會寫第二次（lastPos 記每架最後寫的位置時間，呼叫端保管）。
 * 沒有位置的（只有 Mode-S 高度的）不寫。只有 ok 的輪詢才寫。回傳寫了幾列。
 * ⚠️ 有經緯度：這個檔絕對不能進公開版（PUBLIC_COLUMNS 沒有 tracks、nkust 的檔名白名單不認 -tracks.csv）。
 * @param {{ dir: string, sample: any, now: number, lastPos: Map<string, number> }} p
 */
function appendTracks({ dir, sample, now, lastPos }) {
  if (!(sample && sample.reachable && sample.rxConnected && !sample.shutdown)) return 0;
  const n3 = (/** @type {unknown} */ v, /** @type {number} */ digits) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v * 10 ** digits) / 10 ** digits : "");
  let out = "";
  let count = 0;
  for (const a of sample.aircraft || []) {
    if (!a || !a.hex || typeof a.lat !== "number" || typeof a.lon !== "number" || Math.abs(a.lat) > 90 || Math.abs(a.lon) > 180) continue;
    const age = typeof a.seen_pos === "number" ? a.seen_pos : (a.seen ?? 0);
    if (age > FRESH_SECONDS) continue;
    const hex = String(a.hex).toLowerCase();
    const t = now - Math.round(age * 1000);
    if (t - (lastPos.get(hex) ?? 0) < 500) continue; // 同一個位置已經寫過
    lastPos.set(hex, t);
    const alt = a.alt === "ground" ? 0 : n3(a.alt, 0);
    const sq = cleanCode(a.squawk, /^[0-7]{4}$/);
    out += csvLine([twIso(t), hex.toUpperCase(), cleanCode(a.flight, /^[A-Z0-9]{2,8}$/), n3(a.lat, 5), n3(a.lon, 5), alt, n3(a.speed, 0), n3(a.track, 0), n3(a.vert_rate, 0), sq]);
    count++;
  }
  if (!count) return 0;
  const file = path.join(dir, `${twDate(now)}-tracks.csv`);
  fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(file)) out = BOM + csvLine(TRACK_COLUMNS) + out;
  fs.appendFileSync(file, out);
  if (lastPos.size > 2000) for (const [k, v] of lastPos) if (now - v > 600_000) lastPos.delete(k); // 很久沒出現的清掉
  return count;
}

/** 後台列航跡點檔：新的在前（只有站長後台用） */
function listTrackFiles(dir) {
  try {
    return fs
      .readdirSync(dir)
      .map((name) => {
        const m = name.match(/^(\d{4}-\d{2}-\d{2})-tracks\.csv$/);
        if (!m) return null;
        const st = fs.statSync(path.join(dir, name));
        return { name, date: m[1], kind: "tracks", bytes: st.size, mtimeMs: st.mtimeMs };
      })
      .filter(Boolean)
      .sort((a, b) => b.date.localeCompare(a.date));
  } catch {
    return [];
  }
}

/** 後台列檔案用：dir 底下符合命名的檔案，新的在前（只有 flights／hourly；航跡點檔另外用 listTrackFiles，nkust 的列表不能看到它） */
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
 * enrichDir 有給才會背景抓外部資料（看板／METAR／飛機資料庫，radar-enrich.js；測試不給就不連網）並寫航跡點檔。
 * @param {{ file: string, dir: string, log?: (m: string) => void, radarFile?: string, enrichDir?: string, tracks?: boolean }} p
 */
function createFlightRecorder({ file, dir, log, radarFile, enrichDir, tracks }) {
  const SAVE_EVERY = 10; // 2 秒一次 → 約 20 秒存一次；當機最多少 20 秒的架次細節
  const state = loadState(file);
  let n = 0;
  let nextExportTry = 0;
  let nextDailyTry = 0;
  const { createEnricher } = require("./radar-enrich"); // 延後載入：沒開外部資料的測試不用碰網路相關程式
  const enrich = enrichDir ? createEnricher({ dir: enrichDir, log }) : undefined;
  const lastPos = new Map();
  let trackWarned = false;
  return {
    state,
    enrich,
    onSample(/** @type {any} */ sample, /** @type {number} */ now, /** @type {any} */ types, /** @type {any} */ routes) {
      try {
        recordFlights(state, sample, now);
        if (enrich) enrich.refresh(now, () => new Set([...Object.keys(state.open), ...state.done.map((x) => x.hex)]));
        if (tracks) {
          try {
            appendTracks({ dir, sample, now, lastPos });
          } catch (e) {
            if (log && !trackWarned) log(`RADAR tracks error: ${e && /** @type {any} */ (e).message ? /** @type {any} */ (e).message : e}`);
            trackWarned = true; // 磁碟滿了之類每 2 秒都會錯，只記一次
          }
        }
        let dirty = ++n % SAVE_EVERY === 0;
        if (now >= nextExportTry && !(state.exportedThrough && state.exportedThrough >= hourKey(now - 3600_000))) {
          nextExportTry = now + 60_000; // 失敗時一分鐘後再試，不要每 2 秒重來
          const r = exportPending({ state, dir, now, types, routes, enrich });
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
  FLIGHT_COLUMNS, HOURLY_COLUMNS, TRACK_COLUMNS, TRACK_KEEP_DAYS, DAILY_COLUMNS, appendTracks, listTrackFiles, upgradeHeader, DAILY_HISTORY_FILE, PUBLIC_COLUMNS, dailyRow, appendDailyHistory, dailyHistoryInfo, KEEP_DAYS, SESSION_GAP_MS,
  hourKey, twIso, csvCell, csvLine, emptyState, loadState, saveState, recordFlights, flightRow, hourlyRow, exportPending, listFiles, createFlightRecorder,
};
