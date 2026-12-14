// 國道連假塞車時光機：把 data/freeway-holiday-raw/ 的 TISV 原始檔降採樣成靜態 JSON（2026-12-14）。
// 先跑 scripts/fetch-freeway-holiday.mjs 下載；這支完全不連網路。
// 輸出 public/freeway-holiday/<連假>-<路>-<方向>.json（進 git，頁面一次只載一份）：
//   路段＝features/freeway/data/sections.json 的 SectionID；每段每天一個 48 字元字串（30 分鐘一格，downsample.ts 的 encodeDay）
// 門架換算：每個連假用「那個連假第一天」的門架清單（ETag_YYYYMMDD.xml.gz）——門架會移位換號，不寫死配對。
// 用法：node scripts/build-freeway-holiday.mjs [--partial]   --partial：缺原始檔的日期跳過（開發用；正式產出要全部到齊）
// 顯名聲明：交通部高速公路局「交通資料庫」
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { HOLIDAYS, holidayDates, dayKey, isHoliday } from "../src/features/freeway-holiday/lib/holidays.ts";
import { ROUTES, fileName } from "../src/features/freeway-holiday/lib/routes.ts";
import { addCsv, pairSpeeds, sectionSpeeds, encodeDay, readTar, gantryKm } from "../src/features/freeway-holiday/lib/downsample.ts";

const ROOT = path.join(import.meta.dirname, "..");
const RAW = process.env.FREEWAY_HOLIDAY_RAW || path.join(ROOT, "data", "freeway-holiday-raw");
const OUT = path.join(ROOT, "public", "freeway-holiday");
const partial = process.argv.includes("--partial");
const SOURCE = "交通部高速公路局「交通資料庫」M05A（https://tisvcloud.freeway.gov.tw/）";

const { sections: ALL } = JSON.parse(fs.readFileSync(path.join(ROOT, "src", "features", "freeway", "data", "sections.json"), "utf8"));
const ROADS = new Set(ROUTES.map((r) => r.road));
const SECS = ALL.filter((s) => ROADS.has(s.road) && (s.dir === "S" || s.dir === "N"));

/** ETag.xml → 門架編號 → { road, dir, km }（里程用 LocationMile，沒有就用編號裡的） */
function loadGantries(file) {
  const xml = zlib.gunzipSync(fs.readFileSync(file)).toString("utf8");
  const out = new Map();
  for (const m of xml.matchAll(/<ETag>([\s\S]*?)<\/ETag>/g)) {
    const t = (k) => new RegExp(`<${k}>([^<]*)</${k}>`).exec(m[1])?.[1] ?? null;
    const id = t("ETagGantryID");
    const mile = /^(\d+)[kK]\+(\d+)$/.exec(t("LocationMile") ?? "");
    const km = mile ? Number(mile[1]) + Number(mile[2]) / 1000 : id ? gantryKm(id) : null;
    if (id && km !== null && t("RoadName") && t("RoadDirection")) out.set(id, { road: t("RoadName"), dir: t("RoadDirection"), km });
  }
  if (out.size < 200) throw new Error(`${path.basename(file)} 門架數不對：${out.size}`);
  return out;
}

/** 一天的 tar.gz → SectionID → 48 格車速 */
function loadDay(file, gantries) {
  const tar = zlib.gunzipSync(fs.readFileSync(file));
  const acc = new Map();
  const dec = new TextDecoder();
  let n = 0;
  for (const [name, body] of readTar(tar)) {
    if (!name.endsWith(".csv")) continue;
    addCsv(acc, dec.decode(body), gantries);
    n++;
  }
  if (n < 250) throw new Error(`${path.basename(file)} 只有 ${n} 個 5 分鐘檔（一天應該 288 個）`);
  return { speeds: sectionSpeeds(pairSpeeds(acc), gantries, SECS), files: n };
}

const ymd = (d) => d.replaceAll("-", "");
// 檔案 → { sections:Set, days:[] }
const files = new Map();
const report = [];
for (const kind of Object.keys(HOLIDAYS)) {
  for (const h of HOLIDAYS[kind].years) {
    const dates = holidayDates(h);
    const etag = path.join(RAW, `ETag_${ymd(dates[0])}.xml.gz`);
    if (!fs.existsSync(etag)) {
      if (partial) continue;
      throw new Error(`缺門架清單 ${etag}`);
    }
    const gantries = loadGantries(etag);
    for (const date of dates) {
      const f = path.join(RAW, `M05A_${ymd(date)}.tar.gz`);
      if (!fs.existsSync(f)) {
        if (partial) continue;
        throw new Error(`缺 ${f}`);
      }
      const { speeds, files: n } = loadDay(f, gantries);
      let cells = 0;
      let filled = 0;
      for (const r of ROUTES) {
        for (const { dir } of r.dirs) {
          const key = fileName(kind, r.code, dir);
          if (!files.has(key)) files.set(key, { kind, code: r.code, road: r.road, dir, days: [] });
          const per = new Map();
          for (const s of SECS) {
            if (s.road !== r.road || s.dir !== dir) continue;
            const v = speeds.get(s.id);
            if (!v) continue;
            per.set(s.id, v);
            cells += v.length;
            filled += v.filter((x) => x !== null).length;
          }
          files.get(key).days.push({ year: h.year, date, key: dayKey(kind, h, date), off: isHoliday(h, date), per });
        }
      }
      report.push(`${date} ${kind} 5 分鐘檔 ${n}／288、有車速的格 ${((filled / cells) * 100).toFixed(1)}%`);
    }
  }
}

fs.mkdirSync(OUT, { recursive: true });
let total = 0;
for (const [name, f] of files) {
  // 路段：這條路這個方向、至少一天有資料的段，依行車方向排（南下里程由小到大、北上反過來）
  const ids = new Set(f.days.flatMap((d) => [...d.per.keys()]));
  const secs = SECS.filter((s) => s.road === f.road && s.dir === f.dir && ids.has(s.id)).toSorted((a, b) => (f.dir === "S" ? a.lo - b.lo : b.lo - a.lo));
  const empty = "_".repeat(48);
  const json = {
    kind: f.kind,
    code: f.code,
    dir: f.dir,
    source: SOURCE,
    sections: secs.map((s) => [s.id, s.from, s.to, s.len]),
    days: f.days.map((d) => ({ year: d.year, date: d.date, key: d.key, off: d.off, v: secs.map((s) => (d.per.has(s.id) ? encodeDay(d.per.get(s.id)) : empty)) })),
  };
  const text = JSON.stringify(json);
  fs.writeFileSync(path.join(OUT, name), text);
  total += text.length;
  console.log(`${name}：${secs.length} 段、${json.days.length} 天、${(text.length / 1024).toFixed(1)} KB`);
}
console.log(report.join("\n"));
console.log(`合計 ${files.size} 個檔、${(total / 1024).toFixed(0)} KB → ${path.relative(process.cwd(), OUT)}`);
