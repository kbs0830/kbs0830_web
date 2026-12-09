"use strict";
// 把選舉分析專案（election-analysis）匯出的 JSON 複製到 public/election/，並列出「跟上一版比多了／少了哪些屆次」。
// 用法：node scripts/sync-election.js [來源資料夾]
//   來源預設是 %ELECTION_DIST%，沒設就找 ~/Desktop/01_個人專案/election-analysis/dist/election
//   （先在那邊跑 python src/update.py，它最後會自動驗證；網站端的流程見 election-analysis/docs/ADD_ELECTION.md）
// 只複製固定的 10 個資料檔（＋datasets.json 到 src/features/election-map/data/），每個都要是合法 JSON、各資料集至少有一屆，壞了就整批不動。
// 新增屆次不用改網站程式：輪次、顏色、年份範圍、頁面說明都從這些 JSON 讀（features/election-map/lib/）。

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const FILES = ["geo-county", "geo-town", "m", "p", "l", "c", "v", "ref", "nominal", "meta"];
const LABEL = { m: "縣市長", p: "總統", l: "立委", c: "議員", v: "村里長", ref: "公投" };
const src = process.argv[2] || process.env.ELECTION_DIST || path.join(os.homedir(), "Desktop", "01_個人專案", "election-analysis", "dist", "election");
const dest = path.join(__dirname, "..", "public", "election");
// datasets.json（資料集與政黨定義）要被打包進程式，所以放 src/features/election-map/data/，不放 public/
const CONFIG_DEST = path.join(__dirname, "..", "src", "features", "election-map", "data", "datasets.json");

/** 這個資料集裡有哪些屆次／案件（用來比新舊） */
function keysOf(name, json) {
  if (name === "ref") return json.cases.map((c) => `${c.date} 案${c.no}`);
  if (name in LABEL) return json.cycles.map((c) => `${c}（${json.dates[c]}）`);
  return null;
}

const loaded = FILES.map((name) => {
  const file = path.join(src, `${name}.json`);
  if (!fs.existsSync(file)) throw new Error(`找不到 ${file}（先在 election-analysis 跑 python src/update.py）`);
  const text = fs.readFileSync(file, "utf8");
  const json = JSON.parse(text);
  const keys = keysOf(name, json);
  if (keys && keys.length === 0) throw new Error(`${name}.json 沒有任何屆次`);
  return { name, text, keys };
});

const configText = fs.readFileSync(path.join(src, "datasets.json"), "utf8");
const config = JSON.parse(configText);
for (const f of FILES.filter((n) => n in LABEL)) {
  if (!config.datasets.some((d) => d.file === f)) throw new Error(`datasets.json 沒有定義 ${f}`);
}

let changed = false;
for (const { name, keys } of loaded) {
  if (!keys) continue;
  const old = path.join(dest, `${name}.json`);
  const before = fs.existsSync(old) ? keysOf(name, JSON.parse(fs.readFileSync(old, "utf8"))) : [];
  const added = keys.filter((k) => !before.includes(k));
  const removed = before.filter((k) => !keys.includes(k));
  if (added.length) console.log(`＋ ${LABEL[name]}新增：${added.join("、")}`);
  if (removed.length) console.log(`－ ${LABEL[name]}少了：${removed.join("、")}（確定嗎？）`);
  changed ||= added.length > 0 || removed.length > 0;
}

fs.mkdirSync(dest, { recursive: true });
for (const { name, text } of loaded) fs.writeFileSync(path.join(dest, `${name}.json`), text);
fs.writeFileSync(CONFIG_DEST, configText);
const kb = Math.round(loaded.reduce((a, f) => a + Buffer.byteLength(f.text), 0) / 1024);
console.log(`已複製 ${loaded.length} 個檔（${kb} KB）到 ${dest}${changed ? "" : "（屆次沒有變動）"}`);
console.log("接著：跑 e2e/election-map.spec.ts、看地圖與列表、commit、push；新增屆次記得在部落格或 kbs-site/parts/02.md 補一句。");
