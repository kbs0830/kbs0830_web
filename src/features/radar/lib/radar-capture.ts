import "server-only";
import fs from "node:fs";
import path from "node:path";
import { dataFile, readJsonFile, writeJsonFile } from "@/shared/server/data-file";
import { readDelays } from "@/features/airports/lib/airport-delay-recorder";
import { PLACE_EN } from "@/features/airports/lib/airport-en";
import { twDate } from "@scripts/lib/tw-time.js";
import { computeDay, parseCsv } from "@scripts/lib/radar-capture.js";
import { readState } from "@scripts/lib/radar.js";

// 雷達捕捉率／遺失率（2026-12-03）：定義與口徑寫在 scripts/lib/radar-capture.js 開頭。
// 這裡負責讀檔與快取：過去的日子算一次就存進 data/radar-capture.json（之後不再讀 CSV），今天的每次開頁重算（一個 CSV＋看板，很小）。
// ⚠️ 隱私：只放比例、班數、航班號、時間、對方城市。不放座標、距離、涵蓋範圍，也不依方位分（只分起飛／抵達、國內／國際）。

export type Split = { n: number; got: number };
export type MissedFlight = { code: string; dir: "dep" | "arr"; place: string; time: string; domestic: boolean };
export type CaptureDay = {
  date: string;
  scheduled: number;
  caught: number;
  capturePct: number | null;
  split: { dep: Split; arr: Split; dom: Split; intl: Split };
  missed: MissedFlight[];
  coveredMin: number;
  polls: number;
  online: number;
  downtimePct: number | null;
  aircraft: number;
  noCallsign: number;
  noCallsignPct: number | null;
  updatedAt: number;
};
type Cache = { days: Record<string, CaptureDay> };

const KEEP = 30;
const csvDir = () => process.env.RADAR_CSV_DIR || dataFile(null, "radar-csv");
const cacheFile = () => dataFile("RADAR_CAPTURE_FILE", "radar-capture.json");
const radarFile = () => dataFile("RADAR_FILE", "radar.json");

const readText = (file: string) => {
  try {
    return fs.readFileSync(file, "utf8");
  } catch {
    return "";
  }
};

/** 有 CSV 的日期（近 30 天，舊到新） */
function csvDates(today: string): string[] {
  let names: string[] = [];
  try {
    names = fs.readdirSync(csvDir());
  } catch {
    return [];
  }
  const from = twDate(Date.parse(`${today}T00:00:00+08:00`) - (KEEP - 1) * 86400_000);
  return names
    .map((n) => /^(\d{4}-\d{2}-\d{2})-flights\.csv$/.exec(n)?.[1])
    .filter((d): d is string => !!d && d >= from && d <= today)
    .toSorted();
}

let memo: { key: number; days: CaptureDay[] } | null = null;
/** 近 30 天每天一筆（舊到新）。同一分鐘內重複呼叫（/api/radar 每分鐘被輪詢）直接回上次的結果 */
export function loadCaptureDays(now: number): CaptureDay[] {
  const key = Math.floor(now / 60_000);
  if (memo?.key !== key) memo = { key, days: computeCaptureDays(now) };
  return memo.days;
}

/** 過去的日子只讀快取，缺的才算 */
function computeCaptureDays(now: number): CaptureDay[] {
  const today = twDate(now);
  const cache = readJsonFile<Cache>(cacheFile()) ?? { days: {} };
  const delays = readDelays();
  const radar = readState(radarFile()) as { days?: Record<string, unknown> } | null;
  let dirty = false;
  const out: CaptureDay[] = [];
  for (const date of csvDates(today)) {
    const hit = cache.days[date];
    if (date < today && hit) {
      out.push(hit);
      continue;
    }
    const board = delays?.days?.[date];
    if (!board) continue; // 沒有時刻表紀錄的日子算不出漏接，整天略過
    const dayEnd = Date.parse(`${date}T00:00:00+08:00`) + 86400_000;
    const rec = computeDay({
      date,
      board,
      flights: parseCsv(readText(path.join(csvDir(), `${date}-flights.csv`))),
      hourly: parseCsv(readText(path.join(csvDir(), `${date}-hourly.csv`))),
      radarDay: radar?.days?.[date],
      nowMs: Math.min(now, dayEnd),
    }) as CaptureDay;
    out.push(rec);
    if (date < today) {
      cache.days[date] = rec;
      dirty = true;
    }
  }
  for (const d of Object.keys(cache.days)) if (!out.some((r) => r.date === d) && d < twDate(Date.parse(`${today}T00:00:00+08:00`) - KEEP * 86400_000)) {
    delete cache.days[d];
    dirty = true;
  }
  if (dirty) writeJsonFile(cacheFile(), cache, { atomic: true });
  return out;
}

const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 1000) / 10 : null);

export type CaptureSum = {
  days: number;
  scheduled: number;
  caught: number;
  capturePct: number | null;
  split: CaptureDay["split"];
  downtimePct: number | null;
  noCallsignPct: number | null;
  aircraft: number;
  noCallsign: number;
};

/** 一段日子加總（比例用加總的班數／輪詢數算，不是每天比例的平均） */
export function sumDays(days: CaptureDay[]): CaptureSum {
  const z = (): Split => ({ n: 0, got: 0 });
  const split = { dep: z(), arr: z(), dom: z(), intl: z() };
  let scheduled = 0, caught = 0, polls = 0, online = 0, aircraft = 0, noCallsign = 0;
  for (const d of days) {
    scheduled += d.scheduled;
    caught += d.caught;
    polls += d.polls;
    online += d.online;
    aircraft += d.aircraft;
    noCallsign += d.noCallsign;
    for (const k of ["dep", "arr", "dom", "intl"] as const) {
      split[k].n += d.split[k].n;
      split[k].got += d.split[k].got;
    }
  }
  return {
    days: days.length,
    scheduled,
    caught,
    capturePct: pct(caught, scheduled),
    split,
    downtimePct: polls > 0 ? Math.round((1 - online / polls) * 1000) / 10 : null,
    noCallsignPct: pct(noCallsign, aircraft),
    aircraft,
    noCallsign,
  };
}

/** 區間：最後 n 天（以有資料的天數算，不補空） */
export const lastDays = (days: CaptureDay[], n: number, today: string) => days.filter((d) => d.date >= twDate(Date.parse(`${today}T00:00:00+08:00`) - (n - 1) * 86400_000));

/** 公開 API 的 capture 欄位：只有比例與班數 */
export function captureSummary(now: number) {
  const days = loadCaptureDays(now);
  const today = twDate(now);
  const pick = (s: CaptureSum) => ({
    days: s.days,
    flights: s.scheduled,
    caught: s.caught,
    capturePct: s.capturePct,
    missedPct: s.capturePct == null ? null : Math.round((100 - s.capturePct) * 10) / 10,
    depPct: pct(s.split.dep.got, s.split.dep.n),
    arrPct: pct(s.split.arr.got, s.split.arr.n),
    domesticPct: pct(s.split.dom.got, s.split.dom.n),
    internationalPct: pct(s.split.intl.got, s.split.intl.n),
    downtimePct: s.downtimePct,
    noCallsignPct: s.noCallsignPct,
  });
  return {
    note: "capturePct = scheduled-board flights (departed/arrived) the receiver picked up, only counting periods when it was recording; downtimePct = share of polls the receiver was offline; noCallsignPct = share of received aircraft with no callsign (private, military and helicopters often have none).",
    today: days.find((d) => d.date === today) ? pick(sumDays(days.filter((d) => d.date === today))) : null,
    week: pick(sumDays(lastDays(days, 7, today))),
    month: pick(sumDays(days)),
    daily: days.map((d) => ({ date: d.date, flights: d.scheduled, caught: d.caught, capturePct: d.capturePct, downtimePct: d.downtimePct, noCallsignPct: d.noCallsignPct })),
  };
}

/** 時刻表上的中文航點 → 英文（英文頁用；對不到的顯示 Other destination） */
const ZH_CODE: Record<string, string> = {
  東京: "NRT", 大阪: "KIX", 首爾: "ICN", 馬尼拉: "MNL", 胡志明市: "SGN", 熊本: "KMJ", 香港: "HKG", 札幌: "CTS", 石垣: "ISG", 河內: "HAN", 澳門: "MFM", 沖繩: "OKA", 岡山: "OKJ", 仙台: "SDJ",
  福岡: "FUK", 曼谷: "BKK", 名古屋: "NGO", 釜山: "PUS", 重慶: "CKG", 濟州: "CJU", 吉隆坡: "KUL", 上海: "PVG", 金門: "KNH", 澎湖: "MZG", 七美: "", 花蓮: "HUN", 高松: "TAK", 廈門: "XMN", 小松: "KMQ",
  深圳: "SZX", 武漢: "WUH", 新加坡: "SIN", 峴港: "DAD", 東沙: "", 寧波: "", 福州: "FOC", 望安: "WOT", 南竿: "LZN", 南京: "NKG", 台北: "TSA", 臺北: "TSA", 台中: "RMQ", 臺中: "RMQ", 台南: "TNN", 臺南: "TNN", 台東: "TTT",
};
export function placeEnglish(place: string): string {
  if (place === "七美") return "Qimei";
  if (place === "東沙") return "Dongsha";
  if (place === "寧波") return "Ningbo";
  if (place.includes("金浦")) return PLACE_EN.GMP;
  if (place.includes("廊曼")) return PLACE_EN.DMK;
  if (place.includes("伊丹")) return PLACE_EN.ITM;
  if (place.includes("羽田")) return PLACE_EN.HND;
  const key = Object.keys(ZH_CODE).find((k) => place.startsWith(k));
  return (key && ZH_CODE[key] && PLACE_EN[ZH_CODE[key]]) || "Other destination";
}
