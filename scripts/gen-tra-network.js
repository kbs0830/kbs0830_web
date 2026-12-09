// 台鐵路網資料產生器（2026-12-02）：抓政府資料開放平臺的兩份台鐵官方檔，寫成 src/features/tra/lib/network-data.ts。
//   里程：「臺鐵鐵路里程」https://data.gov.tw/dataset/6999（fkSta 車站代碼、staMil 公里；每條路線自己的起算點）
//   站名：「臺鐵車站基本資料集」https://data.gov.tw/dataset/33425（stationCode、中英文站名）
// 兩份都是國營臺灣鐵路股份有限公司提供，授權：政府資料開放授權條款第 1 版。
// 用法：node scripts/gen-tra-network.js   （需要網路；結果有 commit，平常不用重跑）
const fs = require("node:fs");
const path = require("node:path");

const MILEAGE_URL = "https://ods.railway.gov.tw/tra-ods-web/ods/download/dataResource/f0906cb8dcee4dfd9eb5f8a9a2bd0f5a";
const STATION_URL = "https://ods.railway.gov.tw/tra-ods-web/ods/download/dataResource/0518b833e8964d53bfea3f7691aea0ee";

// 納入的路線：官方里程檔的 lineName → 我們用的 id、單線與否。客運幹線＋有客運的支線；貨運側線、基地線、舊山線、花蓮港線不收。
const WANTED = {
  "西部幹線": { id: "west", zh: "西部幹線（縱貫線，含山線）", en: "Western Trunk (incl. Mountain Line)" },
  "西部幹線 (海線)": { id: "coast", zh: "海線", en: "Coast Line" },
  "成追線": { id: "chengzhui", zh: "成追線", en: "Chengzhui Line" },
  "東部幹線": { id: "east", zh: "東部幹線（宜蘭線、北迴線、臺東線）", en: "Eastern Trunk" },
  "南迴線": { id: "south-link", zh: "南迴線", en: "South-link Line" },
  "內灣線": { id: "neiwan", zh: "內灣線", en: "Neiwan Line", single: true },
  "六家線": { id: "liujia", zh: "六家線", en: "Liujia Line", single: true },
  "平溪線": { id: "pingxi", zh: "平溪線", en: "Pingxi Line", single: true },
  "深澳線": { id: "shenao", zh: "深澳線", en: "Shen'ao Line", single: true },
  "集集線": { id: "jiji", zh: "集集線", en: "Jiji Line", single: true },
  "沙崙線": { id: "shalun", zh: "沙崙線", en: "Shalun Line", single: true },
  "蘇澳新-蘇澳": { id: "suao", zh: "蘇澳新—蘇澳", en: "Suaoxin–Su'ao", single: true },
};

async function getJson(url) {
  const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return JSON.parse((await res.text()).replace(/^﻿/, ""));
}

(async () => {
  const [mil, sta] = await Promise.all([getJson(MILEAGE_URL), getJson(STATION_URL)]);
  const names = Object.fromEntries(sta.map((s) => [s.stationCode, [s.stationName, s.stationEName]]));
  const byLine = new Map();
  for (const r of mil) {
    if (!WANTED[r.lineName]) continue;
    (byLine.get(r.lineName) ?? byLine.set(r.lineName, []).get(r.lineName)).push([r.fkSta, Number(r.staMil)]);
  }
  const lines = [];
  const used = new Set();
  for (const [name, meta] of Object.entries(WANTED)) {
    const stops = byLine.get(name);
    if (!stops) throw new Error(`里程檔裡找不到路線：${name}`);
    stops.sort((a, b) => a[1] - b[1]); // 檔案裡東部幹線是倒著排的，一律依里程由小到大
    // 1001「臺北-環島」是臺北站（1000）的別名、里程相同，旅客看不到；拿掉，不然「在臺北-環島與萬華之間」這種地點會出現
    if (meta.id === "west") stops.splice(0, stops.length, ...stops.filter(([c]) => c !== "1001"));
    for (const [c] of stops) used.add(c);
    if (meta.id === "south-link") {
      // 南迴線大部分是單線（中文維基百科〈南迴鐵路雙軌化暨提升為快鐵計畫〉）：屏東—枋寮當雙線，枋寮（5120）—臺東當單線。
      // 單線裡已雙軌化的小段（菩安隧道西口—中央隧道東口）我沒有逐站資料，照單線處理＝只在車站會車，多半也是這樣排的
      const cut = stops.findIndex(([c]) => c === "5120");
      lines.push({ ...meta, stops: stops.slice(0, cut + 1) });
      lines.push({ ...meta, id: "south-link-single", zh: "南迴線（枋寮—臺東，單線）", en: "South-link Line (Fangliao–Taitung, single track)", single: true, stops: stops.slice(cut) });
    } else lines.push({ ...meta, stops });
  }
  const stations = {};
  for (const c of [...used].toSorted((a, b) => a.localeCompare(b))) if (names[c]) stations[c] = names[c];
  const out =
    `// 由 scripts/gen-tra-network.js 產生，不要手改（2026-12-02）。\n` +
    `// 里程：政府資料開放平臺「臺鐵鐵路里程」https://data.gov.tw/dataset/6999；站名：「臺鐵車站基本資料集」https://data.gov.tw/dataset/33425\n` +
    `// 國營臺灣鐵路股份有限公司提供，政府資料開放授權條款第 1 版。里程是各路線自己的起算點（西部幹線從基隆、東部幹線從八堵、南迴線從屏東…）。\n` +
    `// 沒有站名的代碼是信號站（資料裡有里程、時刻表不停靠）。\n\n` +
    `export interface NetLine {\n  id: string;\n  zh: string;\n  en: string;\n  /** 單線區間：交會只會發生在車站 */\n  single?: boolean;\n  /** [車站代碼, 公里]，依里程由小到大 */\n  stops: readonly (readonly [string, number])[];\n}\n\n` +
    `/** 車站代碼 → [中文站名, 英文站名]（只有時刻表會停靠的站有名字） */\nexport const STATION_NAMES: Readonly<Record<string, readonly [string, string]>> = ${JSON.stringify(stations)};\n\n` +
    `export const NET_LINES: readonly NetLine[] = ${JSON.stringify(lines)};\n`;
  const dest = path.join(__dirname, "..", "src", "features", "tra", "lib", "network-data.ts");
  fs.writeFileSync(dest, out);
  console.log(`寫入 ${dest}：${lines.length} 條路線、${Object.keys(stations).length} 個站名、${[...used].length} 個節點`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
