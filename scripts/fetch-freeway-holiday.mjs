// 國道連假塞車時光機：從高公局交通資料庫（TISV）下載歷年連假的原始檔（2026-12-14，一次性離線腳本，網站執行時不連 TISV）。
// 抓什麼：
//   M05A 每日 tar.gz（門架之間每 5 分鐘的區間平均車速）：/history/TDCS/M05A/M05A_YYYYMMDD.tar.gz，一個約 3～3.5MB
//   每個連假第一個日期的門架清單：/history/motc20/ETag/YYYYMMDD/ETag_0000.xml.gz（約 12KB；01H 高架要靠它分汐五／五楊）
//   日期清單在 src/features/freeway-holiday/lib/holidays.ts（66 天＋9 份門架清單＝75 個請求）
// 節制（TISV 注意事項第 10 點：重複擷取間隔要大於 40 秒）：
//   單執行緒、一次一個請求、每個請求之間至少 GAP_MS（預設 61 秒）；已經下載完的檔跳過（先寫 .part 再改名，所以有正式檔名＝完整）；
//   收到非 200、內容不是 gzip 就停下來，不重試。全部跑完約 75 分鐘。
// 用法：node scripts/fetch-freeway-holiday.mjs [--dry]   輸出：data/freeway-holiday-raw/（/data/ 在 .gitignore）
// 對外的顯名聲明：交通部高速公路局「交通資料庫」（注意事項第 9 點）
import fs from "node:fs";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { HOLIDAYS, allDates, holidayDates } from "../src/features/freeway-holiday/lib/holidays.ts";

const BASE = "https://tisvcloud.freeway.gov.tw/history";
const OUT = process.env.FREEWAY_HOLIDAY_RAW || path.join(import.meta.dirname, "..", "data", "freeway-holiday-raw");
const GAP_MS = Math.max(41_000, Number(process.env.GAP_MS) || 61_000);
const dry = process.argv.includes("--dry");

const ymd = (d) => d.replaceAll("-", "");
const jobs = [];
for (const d of allDates()) jobs.push({ url: `${BASE}/TDCS/M05A/M05A_${ymd(d)}.tar.gz`, file: `M05A_${ymd(d)}.tar.gz` });
for (const k of Object.keys(HOLIDAYS)) {
  for (const y of HOLIDAYS[k].years) {
    const d = ymd(holidayDates(y)[0]);
    jobs.push({ url: `${BASE}/motc20/ETag/${d}/ETag_0000.xml.gz`, file: `ETag_${d}.xml.gz` });
  }
}

fs.mkdirSync(OUT, { recursive: true });
const todo = jobs.filter((j) => !fs.existsSync(path.join(OUT, j.file)));
console.log(`共 ${jobs.length} 個檔，已有 ${jobs.length - todo.length}，要抓 ${todo.length}（間隔 ${GAP_MS / 1000} 秒，約 ${Math.ceil((todo.length * GAP_MS) / 60_000)} 分鐘）→ ${OUT}`);
if (dry) {
  for (const j of todo) console.log(j.url);
  process.exit(0);
}

let first = true;
for (const [i, j] of todo.entries()) {
  if (!first) await sleep(GAP_MS);
  first = false;
  let res;
  try {
    res = await fetch(j.url, { headers: { "user-agent": "Mozilla/5.0 (personal research; one request per minute)" }, signal: AbortSignal.timeout(120_000) });
  } catch (e) {
    console.error(`停止：${j.url} 連線失敗（${e.message}）`);
    process.exit(1);
  }
  if (res.status !== 200) {
    console.error(`停止：${j.url} 回 ${res.status}`);
    process.exit(1);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 100 || buf[0] !== 0x1f || buf[1] !== 0x8b) {
    console.error(`停止：${j.url} 內容不是 gzip（${buf.length} bytes）`);
    process.exit(1);
  }
  const dest = path.join(OUT, j.file);
  fs.writeFileSync(`${dest}.part`, buf);
  fs.renameSync(`${dest}.part`, dest);
  console.log(`${new Date().toISOString()} ${i + 1}/${todo.length} ${j.file} ${buf.length}`);
}
console.log("全部完成");
