// 自家雷達「航班號查詢」的輕量索引（2026-12-09，使用者：輸入航班號，看自家雷達有沒有收到過、哪幾天收到）。
//
// 為什麼另外做一份：radar.json 只留每天各家航空公司「幾架」，沒有班號；有班號的只有站長後台的每小時 CSV
// （radar-flights.js，有 ICAO 位址、註冊號、起降地等敏感欄位、只留 90 天、每小時整點才寫）。公開查詢不能去讀那份，
// 所以在 radar.js 的輪詢旁邊記一份只有「日期 → 當天收到的商用航班呼號」的索引：data/radar-callsigns.json
//   { v: 1, since: "YYYY-MM-DD", backfilled: true, days: { "2026-12-09": ["CAL104", "EVA2195", …] } }
//
// 規則：
//   - 只收商用航班呼號（航空公司 ICAO 三碼＋班號，跟 radar.js 的 airlineOf／「航班」數同一個定義）；
//     註冊號當呼號的私人機（B55507、JA123A、N123AB）、沒有呼號的軍機與直升機一律不收
//   - 只有日期，沒有時間、位置、高度、ICAO 位址、註冊號
//   - 保留天數跟 radar.json 的 days 一樣（KEEP_DAYS 120 天，由 radar.js 傳進來），過期的日子整天刪掉
//   - 接收器有在線的日子，就算一班商用航班都沒收到也記一個空陣列：查詢的「N 天中有 M 天」的 N＝有在收的天數
//   - 第一次跑時從站長後台的每小時 CSV（2026-12-03 起）回填呼號欄，只拿呼號、其他欄位不碰
//
// 查詢（lookupFlight）：班號正規化成「對旅客的班號」比對：CAL0126、CAL126、CI 126、ci0126 都算同一班（scripts/lib/airline-codes.js 的對照表）。

const fs = require("node:fs");
const path = require("node:path");
const { twDate } = require("./tw-time");
const { iataFlight } = require("./airline-codes");

const DEFAULT_KEEP_DAYS = 120; // radar.js 的 KEEP_DAYS（測試檢查兩邊一樣）
const PRESENT_SECONDS = 60; // 跟 radar.js 的 RECENT_SECONDS 一樣：60 秒內有收到才算「現在收到」
const MAX_PER_DAY = 3000; // 異常保護：一天的商用航班呼號不會超過這個數（實際約 200～300）
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** 商用航班呼號（航空公司 ICAO 三碼＋1～4 位數字＋0～2 個字母）→ 大寫去空白；其他（註冊號、空白、軍機代號）回 null */
function commercialCallsign(raw) {
  const cs = String(raw ?? "").trim().toUpperCase();
  return /^[A-Z]{3}\d{1,4}[A-Z]{0,2}$/.test(cs) ? cs : null;
}

/**
 * 班號 → 比對用的鍵（對旅客的班號、去掉前導零）：CAL0126 → CI126、UIA9177 → B79177、對照表沒有的三碼照舊（ABC012 → ABC12）。
 * 使用者輸入也走這裡：大小寫、空白、連字號都可以（"ci 126"、"CI-0126"）。看不懂回 null
 * @param {unknown} raw @returns {string | null}
 */
function flightKey(raw) {
  const s = String(raw ?? "").toUpperCase().replace(/[\s-]/g, "");
  if (s.length > 10) return null;
  const icao = s.match(/^([A-Z]{3})(\d{1,4})([A-Z]{0,2})$/);
  if (icao) return iataFlight(s) || `${icao[1]}${Number(icao[2])}${icao[3]}`;
  // IATA 兩碼（可以有一個數字：7C、5J、B7），至少一個字母
  const iata = s.match(/^([A-Z0-9]{2})(\d{1,4})([A-Z]?)$/);
  if (iata && /[A-Z]/.test(iata[1])) return `${iata[1]}${Number(iata[2])}${iata[3]}`;
  return null;
}

/** 讀索引；不存在或壞掉回空的（壞掉時不覆蓋舊檔交給呼叫端判斷：這裡回 null） @returns {any} */
function readIndex(file) {
  try {
    const j = JSON.parse(fs.readFileSync(file, "utf8"));
    return j && typeof j === "object" && j.days && typeof j.days === "object" ? j : null;
  } catch {
    return null;
  }
}

const emptyIndex = (now) => ({ v: 1, since: twDate(now), days: {} });

/** 刪掉超過 keepDays 的日子，回傳有沒有刪 */
function prune(index, now, keepDays) {
  const cutoff = twDate(now - keepDays * 86400_000);
  let changed = false;
  for (const d of Object.keys(index.days))
    if (!DATE.test(d) || d < cutoff) {
      delete index.days[d];
      changed = true;
    }
  return changed;
}

/** 把一批呼號加進某一天（去重），回傳加了幾個 */
function addAll(index, date, callsigns) {
  const list = (index.days[date] = Array.isArray(index.days[date]) ? index.days[date] : []);
  const have = new Set(list);
  let added = 0;
  for (const raw of callsigns) {
    const cs = commercialCallsign(raw);
    if (!cs || have.has(cs) || list.length >= MAX_PER_DAY) continue;
    have.add(cs);
    list.push(cs);
    added++;
  }
  return added;
}

/**
 * 一次輪詢併進索引（就地改 index）。sample 跟 radar.js 的 applySample 同一份：{ reachable, rxConnected, shutdown, aircraft: [{ flight, seen }] }。
 * 接收器不在線就什麼都不做；在線就確保今天有一格（空陣列也算「有在收」），再加進這次收到的商用航班呼號。回傳有沒有改到
 * @param {any} index @param {any} sample @param {number} now @param {number} [keepDays]
 */
function recordCallsigns(index, sample, now, keepDays = DEFAULT_KEEP_DAYS) {
  let changed = prune(index, now, keepDays);
  const ok = Boolean(sample && sample.reachable && sample.rxConnected && !sample.shutdown);
  if (!ok) return changed;
  const date = twDate(now);
  if (!Array.isArray(index.days[date])) {
    index.days[date] = [];
    changed = true;
  }
  const present = (sample.aircraft || []).filter((a) => a && (a.seen ?? 0) <= PRESENT_SECONDS).map((a) => a.flight);
  if (addAll(index, date, present) > 0) changed = true;
  return changed;
}

/** 一行 CSV 拆欄（RFC 4180：雙引號包住的欄位裡可以有逗號、"" 是一個引號） */
function splitCsvLine(line) {
  const out = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (c === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === ",") {
      out.push(cur);
      cur = "";
    } else cur += c;
  }
  out.push(cur);
  return out;
}

/**
 * 從站長後台的每小時 CSV（<dir>/YYYY-MM-DD-flights.csv）回填呼號（就地改 index，聯集、重跑也不會重複）。
 * 只讀 callsign 一欄；超過 keepDays 的檔案跳過。回傳回填了幾天
 * @param {any} index @param {string} dir @param {number} now @param {number} [keepDays]
 */
function backfillFromCsv(index, dir, now, keepDays = DEFAULT_KEEP_DAYS) {
  let files = [];
  try {
    files = fs.readdirSync(dir).filter((f) => /^\d{4}-\d{2}-\d{2}-flights\.csv$/.test(f)).sort();
  } catch {
    return 0;
  }
  const cutoff = twDate(now - keepDays * 86400_000);
  let n = 0;
  for (const f of files) {
    const date = f.slice(0, 10);
    if (date < cutoff) continue;
    let text = "";
    try {
      text = fs.readFileSync(path.join(dir, f), "utf8").replace(/^﻿/, "");
    } catch {
      continue;
    }
    const lines = text.split(/\r?\n/).filter(Boolean);
    const col = lines.length ? splitCsvLine(lines[0]).indexOf("callsign") : -1;
    if (col < 0) continue;
    addAll(index, date, lines.slice(1).map((l) => splitCsvLine(l)[col]));
    n++;
  }
  if (n && (!index.since || [...Object.keys(index.days)].sort()[0] < index.since)) index.since = Object.keys(index.days).sort()[0];
  return n;
}

/**
 * 查一個班號：{ flight 正規化後的班號, days 有在收的天數, hits 收到的天數, last 最近一次（日期）, from／to 索引最早／最晚的日子, dates 收到的日子（舊到新） }。
 * 班號看不懂回 null。只有日期，沒有時間、位置、高度
 * @param {any} index @param {unknown} query
 */
function lookupFlight(index, query) {
  const key = flightKey(query);
  if (!key) return null;
  const all = Object.keys((index && index.days) || {}).filter((d) => DATE.test(d)).sort();
  const dates = all.filter((d) => {
    const list = index.days[d];
    return Array.isArray(list) && list.some((cs) => flightKey(cs) === key);
  });
  return { flight: key, days: all.length, hits: dates.length, last: dates.at(-1) ?? null, from: all[0] ?? null, to: all.at(-1) ?? null, dates };
}

/**
 * radar.js 的輪詢用：索引放記憶體，有變才寫檔（先寫暫存再改名）；檔案被別的 process 改過（換版時新舊前門短暫同時跑）就重讀再併。
 * 第一次（索引沒有 backfilled）從 csvDir 回填。onSample 自己包 try/catch，不會影響雷達統計
 * @param {{ file: string, csvDir?: string, keepDays?: number, log?: (s: string) => void }} opts
 */
function createCallsignIndex({ file, csvDir, keepDays = DEFAULT_KEEP_DAYS, log }) {
  let index = null;
  let mtime = 0;
  const load = (now) => {
    const disk = readIndex(file);
    let st = 0;
    try {
      st = fs.statSync(file).mtimeMs;
    } catch {}
    mtime = st;
    return disk || emptyIndex(now);
  };
  const save = () => {
    const tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(index));
    fs.renameSync(tmp, file);
    try {
      mtime = fs.statSync(file).mtimeMs;
    } catch {}
  };
  return {
    onSample(sample, now) {
      try {
        let changed = false;
        if (!index) index = load(now);
        else {
          // 別人寫過（mtime 不是我上次寫的）：讀回來，把記憶體裡今天的併進去
          let st = 0;
          try {
            st = fs.statSync(file).mtimeMs;
          } catch {}
          if (st && st !== mtime) {
            const mine = index;
            index = load(now);
            for (const [d, list] of Object.entries(mine.days)) if (addAll(index, d, list) > 0) changed = true;
          }
        }
        if (!index.backfilled && csvDir) {
          const n = backfillFromCsv(index, csvDir, now, keepDays);
          index.backfilled = true;
          changed = true;
          if (log && n) log(`RADAR callsign index backfilled ${n} day(s) from CSV`);
        }
        if (recordCallsigns(index, sample, now, keepDays)) changed = true;
        if (changed) save();
      } catch (e) {
        if (log) log(`RADAR callsign index error: ${e && e.message ? e.message : e}`);
      }
    },
  };
}

module.exports = { DEFAULT_KEEP_DAYS, commercialCallsign, flightKey, readIndex, recordCallsigns, backfillFromCsv, lookupFlight, createCallsignIndex };
