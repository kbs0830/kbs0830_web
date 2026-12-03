// 雷達歷史回補（2026-12-03）：從 adsb.lol 公開的每日全球 ADS-B 歷史檔，取出「高雄周邊」的逐架次資料。
//
// 資料來源與授權：https://www.adsb.lol/docs/open-data/historical（GitHub Releases：adsblol/globe_history_<年>）
//   ODbL 1.0（https://opendatacommons.org/licenses/odbl/1.0/；餵資料者另以 CC0 釋出）。這份是衍生資料庫，要註明出處＋用同樣授權分享。
//   這是公開的第三方資料，不是自家接收器收到的；方框中心是小港機場的公開座標，跟接收器位置無關。
//
// 做法：每天的檔案（約 3.6 GB，.tar.aa／.tar.ab 兩段）用串流下載，邊收邊解 tar，不存原始檔——只解析需要的欄位
//   （hex、註冊號、機型、營運者、每個點的 時間／經緯度／高度／地速、呼號、squawk），單一檔案大小有上限、gunzip 有輸出上限（當不受信任的資料）。
// 輸出（預設 data/radar-history/，--out 可改）：
//   YYYY-MM-DD-flights.csv    逐架次（欄位同自家 CSV，另加 source=adsb.lol；日期與時間都是 UTC，因為 adsb.lol 一個檔案就是一個 UTC 日）
//   daily-history.csv         每日統計（同自家 daily-history.csv 的欄位，另加 source；uptime_pct／polls 留空）
// 可重跑、可續傳：已經有 YYYY-MM-DD-flights.csv 的日期跳過；每天寫完才改名，中斷不會留下半個檔。
//
// 用法：node scripts/backfill-adsblol.mjs --days 7                （從最新有檔的一天往前補 7 天）
//       node scripts/backfill-adsblol.mjs --dates 2026-11-20,2026-11-21 [--out DIR] [--probe]（--probe 只量這一天的下載量與時間）
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { setTimeout as sleep } from "node:timers/promises";

// 低 CPU 優先順序，不搶正式站部署
try { os.setPriority(0, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* 沒權限就算了 */ }

const BOX = { latMin: 22.5771 - 1.35, latMax: 22.5771 + 1.35, lonMin: 120.35 - 1.46, lonMax: 120.35 + 1.46 }; // 小港機場為中心、約 ±150 km
const SESSION_GAP_S = 5 * 60;
const MAX_ENTRY_BYTES = 64 * 1024 * 1024; // tar 內單一檔案上限（超過略過）
const MAX_GUNZIP_BYTES = 128 * 1024 * 1024;
const RELEASE_BASE = "https://github.com/adsblol/globe_history";
const INSTANCES = ["prod-0", "staging-0"]; // prod 優先，沒有才用 staging

const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(`--${name}`); return i < 0 ? dflt : (args[i + 1] ?? true); };
const OUT = path.resolve(String(opt("out", path.join(import.meta.dirname, "..", "data", "radar-history"))));
const PROBE = args.includes("--probe");

const pad = (n) => String(n).padStart(2, "0");
const iso = (s) => new Date(s * 1000).toISOString().slice(0, 19) + "Z";
const csvCell = (v) => {
  let s = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // 公式注入（同自家 CSV）
  return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};

const FLIGHT_COLUMNS = [
  "first_seen", "last_seen", "duration_s", "icao24", "callsign", "registration", "aircraft_type",
  "airline_icao", "airline_name", "operator", "origin_iata", "destination_iata", "origin_icao", "destination_icao",
  "max_alt_ft", "min_alt_ft", "max_gs_kt", "reports", "squawk", "source",
];
const DAILY_COLUMNS = [
  "date", "unique_aircraft", "peak_concurrent", "uptime_pct", "polls", "airlines", "types", "top_airline", "top_type",
  ...Array.from({ length: 24 }, (_, h) => `hour_peak_${pad(h)}`), "source",
];

const inBox = (lat, lon) => typeof lat === "number" && typeof lon === "number" && lat >= BOX.latMin && lat <= BOX.latMax && lon >= BOX.lonMin && lon <= BOX.lonMax;
const code = (v, re) => { const s = String(v ?? "").trim().toUpperCase(); return re.test(s) ? s : ""; };

/** 一個 trace JSON → 方框內的架次（連續在框內、點間隔 ≤ 5 分鐘算同一架次）。回傳 { sessions, minutes:Set } */
function sessionsOf(j) {
  const hex = code(j?.icao, /^~?[0-9A-F]{6}$/);
  if (!hex || !Array.isArray(j.trace) || typeof j.timestamp !== "number") return null;
  const reg = code(j.r, /^[A-Z0-9-]{1,12}$/);
  const type = code(j.t, /^[A-Z0-9]{2,4}$/);
  const op = typeof j.ownOp === "string" ? j.ownOp.replace(/[^\x20-\x7E]/g, "").slice(0, 60).trim() : "";
  const out = [];
  const minutes = new Set();
  let cur = null;
  for (const p of j.trace) {
    if (!Array.isArray(p) || typeof p[0] !== "number") continue;
    const t = j.timestamp + p[0];
    if (!inBox(p[1], p[2])) { if (cur) { out.push(cur); cur = null; } continue; }
    if (cur && t - cur.last > SESSION_GAP_S) { out.push(cur); cur = null; }
    cur ??= { first: t, last: t, flight: "", squawk: "", altMin: null, altMax: null, gsMax: null, reports: 0 };
    cur.last = t; cur.reports++;
    minutes.add(Math.floor(t / 60));
    const alt = p[3] === "ground" ? 0 : typeof p[3] === "number" && Number.isFinite(p[3]) ? Math.round(p[3]) : null;
    if (alt !== null) { cur.altMin = cur.altMin === null ? alt : Math.min(cur.altMin, alt); cur.altMax = cur.altMax === null ? alt : Math.max(cur.altMax, alt); }
    if (typeof p[4] === "number" && p[4] >= 0 && p[4] < 1500) cur.gsMax = Math.max(cur.gsMax ?? 0, Math.round(p[4]));
    const ac = p[8];
    if (ac && typeof ac === "object") {
      const f = code(ac.flight, /^[A-Z0-9]{2,8}$/); if (f) cur.flight = f;
      const sq = code(ac.squawk, /^[0-7]{4}$/); if (sq) cur.squawk = sq;
    }
  }
  if (cur) out.push(cur);
  return out.length ? { hex, reg, type, op, sessions: out, minutes } : null;
}

/** 非同步 Buffer 串流 → tar 項目（只回傳名稱符合的檔案內容，其他略過） */
async function* tarEntries(chunks, wanted) {
  let buf = Buffer.alloc(0);
  const queue = [];
  const it = chunks[Symbol.asyncIterator]();
  let ended = false;
  const need = async (n) => { // 湊滿 n 個位元組；結束時回傳 false
    while (buf.length < n) {
      if (ended) return false;
      const r = await it.next();
      if (r.done) { ended = true; return false; }
      queue.push(r.value);
      if (queue.length > 16 || buf.length + r.value.length >= n) { buf = Buffer.concat([buf, ...queue.splice(0)]); }
    }
    return true;
  };
  const flush = () => { if (queue.length) buf = Buffer.concat([buf, ...queue.splice(0)]); };
  const take = (n) => { flush(); const b = buf.subarray(0, n); buf = buf.subarray(n); return b; };
  const skip = async (n) => { // 丟掉 n 個位元組（不必先湊滿）
    while (n > 0) {
      flush();
      if (buf.length === 0) { if (ended) return; const r = await it.next(); if (r.done) { ended = true; return; } buf = r.value; }
      const k = Math.min(n, buf.length); buf = buf.subarray(k); n -= k;
    }
  };
  let longName = null;
  for (;;) {
    if (!(await need(512))) return;
    flush();
    const h = take(512);
    if (h.every((b) => b === 0)) continue; // 結尾的空區塊
    let name = h.toString("latin1", 0, 100).replace(/\0.*$/, "");
    const prefix = h.toString("latin1", 345, 500).replace(/\0.*$/, "");
    if (prefix && h.toString("latin1", 257, 262) === "ustar") name = `${prefix}/${name}`;
    const size = parseInt(h.toString("latin1", 124, 136).replace(/\0.*$/, "").trim() || "0", 8);
    const type = String.fromCharCode(h[156] || 48);
    if (!Number.isFinite(size) || size < 0) throw new Error("tar 標頭損毀");
    const padded = Math.ceil(size / 512) * 512;
    if (type === "L" && size < 4096) { // GNU 長檔名
      await need(padded); longName = take(padded).toString("latin1", 0, size).replace(/\0.*$/, ""); continue;
    }
    if (type === "x" || type === "g") { await skip(padded); continue; } // pax 擴充標頭：略過
    if (longName) { name = longName; longName = null; }
    if ((type === "0" || type === "\0") && size <= MAX_ENTRY_BYTES && wanted(name)) {
      await need(padded);
      yield { name, data: Buffer.from(take(padded).subarray(0, size)) };
    } else await skip(padded);
  }
}

async function* downloadParts(tag, repoYear, counters) {
  for (const suffix of ["aa", "ab", "ac", "ad", "ae", "af"]) {
    const url = `${RELEASE_BASE}_${repoYear}/releases/download/${tag}/${tag}.tar.${suffix}`;
    const res = await fetch(url, { redirect: "follow" });
    if (res.status === 404) { if (suffix === "aa") throw Object.assign(new Error("404"), { notFound: true }); return; }
    if (!res.ok || !res.body) throw new Error(`HTTP ${res.status} ${url}`);
    for await (const c of res.body) { counters.bytes += c.length; yield Buffer.from(c); }
  }
}

async function processDay(date) {
  const [y, m, d] = date.split("-");
  let lastErr;
  for (const inst of INSTANCES) {
    const tag = `v${y}.${m}.${d}-planes-readsb-${inst}`;
    for (let attempt = 1; attempt <= 3; attempt++) {
      const counters = { bytes: 0 };
      const t0 = Date.now();
      try {
        const rows = [];
        const aircraft = new Set();
        const minuteCount = new Uint16Array(1440);
        const dayStart = Date.parse(`${date}T00:00:00Z`) / 60000;
        const airlines = new Map(), types = new Map();
        let traces = 0, parsed = 0, bad = 0;
        for await (const e of tarEntries(downloadParts(tag, y, counters), (n) => /(^|\/)traces\/[0-9a-f]{2}\/trace_full_~?[0-9a-f]{6}\.json$/.test(n))) {
          traces++;
          let j;
          try {
            const raw = e.data[0] === 0x1f && e.data[1] === 0x8b ? zlib.gunzipSync(e.data, { maxOutputLength: MAX_GUNZIP_BYTES }) : e.data;
            j = JSON.parse(raw.toString("utf8"));
          } catch { bad++; continue; }
          const r = sessionsOf(j);
          if (!r) continue;
          parsed++;
          aircraft.add(r.hex);
          for (const mn of r.minutes) { const i = mn - dayStart; if (i >= 0 && i < 1440) minuteCount[i]++; }
          for (const s of r.sessions) {
            const flight = s.flight;
            const airline = /^[A-Z]{3}\d/.test(flight) ? flight.slice(0, 3) : "";
            if (airline) airlines.set(airline, (airlines.get(airline) ?? 0) + 1);
            if (r.type) types.set(r.type, (types.get(r.type) ?? 0) + 1);
            rows.push([iso(s.first), iso(s.last), Math.round(s.last - s.first), r.hex.replace("~", ""), flight, r.reg, r.type, airline, "", r.op, "", "", "", "", s.altMax ?? "", s.altMin ?? "", s.gsMax ?? "", s.reports, s.squawk, "adsb.lol"]);
          }
        }
        if (traces === 0) throw new Error("tar 裡沒有 trace 檔");
        rows.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
        const hourPeak = Array.from({ length: 24 }, (_, h) => Math.max(0, ...minuteCount.subarray(h * 60, h * 60 + 60)));
        const top = (mp) => [...mp].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
        const daily = [date, aircraft.size, Math.max(...hourPeak), "", "", airlines.size, types.size, top(airlines), top(types), ...hourPeak, "adsb.lol"];
        return { rows, daily, tag, bytes: counters.bytes, seconds: (Date.now() - t0) / 1000, traces, parsed, bad };
      } catch (err) {
        lastErr = err;
        if (err?.notFound) break; // 這個 instance 沒有這天
        console.error(`  ${date} ${inst} 第 ${attempt} 次失敗：${err?.message}`);
        await sleep(5000 * attempt);
      }
    }
  }
  throw lastErr ?? new Error("下載失敗");
}

function writeDay(date, res) {
  fs.mkdirSync(OUT, { recursive: true });
  const body = "﻿" + [FLIGHT_COLUMNS, ...res.rows].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
  const file = path.join(OUT, `${date}-flights.csv`);
  fs.writeFileSync(`${file}.tmp`, body);
  fs.renameSync(`${file}.tmp`, file); // 最後才改名：有這個檔就代表這天做完了
  // 每日統計：讀舊的、換掉同一天、依日期排序
  const dfile = path.join(OUT, "daily-history.csv");
  const old = fs.existsSync(dfile) ? fs.readFileSync(dfile, "utf8").replace(/^﻿/, "").split(/\r?\n/).slice(1).filter(Boolean) : [];
  const lines = old.filter((l) => !l.startsWith(`${date},`));
  lines.push(res.daily.map(csvCell).join(","));
  lines.sort();
  fs.writeFileSync(`${dfile}.tmp`, "﻿" + DAILY_COLUMNS.join(",") + "\r\n" + lines.join("\r\n") + "\r\n");
  fs.renameSync(`${dfile}.tmp`, dfile);
}

async function latestDate() {
  const res = await fetch("https://api.github.com/repos/adsblol/globe_history_2026/releases/latest", { headers: { "user-agent": "backfill-adsblol" } });
  if (!res.ok) throw new Error(`查最新日期失敗 HTTP ${res.status}（可改用 --dates）`);
  const m = /^v(\d{4})\.(\d{2})\.(\d{2})-/.exec((await res.json()).tag_name ?? "");
  if (!m) throw new Error("看不懂最新 release 的 tag");
  return `${m[1]}-${m[2]}-${m[3]}`;
}

let dates;
if (opt("dates", null)) dates = String(opt("dates")).split(",").map((s) => s.trim());
else {
  const n = Number(opt("days", 7));
  const end = Date.parse(`${await latestDate()}T00:00:00Z`);
  dates = Array.from({ length: n }, (_, i) => new Date(end - i * 86400_000).toISOString().slice(0, 10));
}
if (!dates.every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))) throw new Error("日期格式要 YYYY-MM-DD");

let totalRows = 0, totalBytes = 0;
for (const date of dates) {
  if (!PROBE && fs.existsSync(path.join(OUT, `${date}-flights.csv`))) { console.log(`${date} 已有，跳過`); continue; }
  console.log(`${date} 下載處理中…`);
  try {
    const res = await processDay(date);
    totalRows += res.rows.length; totalBytes += res.bytes;
    console.log(`${date} ${res.tag}：下載 ${(res.bytes / 1e9).toFixed(2)} GB、${res.seconds.toFixed(0)} 秒、trace ${res.traces}（解析失敗 ${res.bad}）、高雄周邊 ${res.parsed} 架 ${res.rows.length} 架次、同時最多 ${res.daily[2]}`);
    if (!PROBE) writeDay(date, res);
  } catch (err) {
    console.error(`${date} 失敗：${err?.message}（之後重跑會從這天繼續）`);
  }
}
console.log(`完成：${totalRows} 架次、下載 ${(totalBytes / 1e9).toFixed(1)} GB`);
