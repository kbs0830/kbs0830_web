// 產生 src/features/water-hardness/data/hardness.json：台灣自來水硬度地圖的整理檔（2026-12-02）。
// 用法：node scripts/gen-water-hardness.js            （下載最新 CSV）
//       node scripts/gen-water-hardness.js --dir <資料夾>（讀 qual5.csv、tp.csv，離線重跑）
// 來源（都是政府資料開放授權條款第 1 版）：
//   台水  https://data.gov.tw/dataset/36605  → https://www.water.gov.tw/opendata/qual5.csv（縣市別、鄉鎮市區別、總硬度）
//   北水  https://data.gov.tw/dataset/139258 → data.taipei 的「各淨水場清水水質」CSV（只有淨水場，沒有行政區）
// 規則：台水 CSV 的縣市鄉鎮必須能 100% 對到地圖底圖（public/election/geo-town.json）；對不到就失敗，不猜、不內插。
// 台北市只有「淨水場」數值、沒有行政區對照，所以不畫成行政區面量，另外存 taipei 區塊。
"use strict";
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const TW_URL = "https://www.water.gov.tw/opendata/qual5.csv";
const TP_URL = "https://data.taipei/api/dataset/ee8842ea-25a2-4cd2-a6c0-d50b37ab18d0/resource/e4ca5019-b923-4423-a3af-af166e976f35/download";

/** 簡單 CSV 解析（支援雙引號欄位） */
function parseCsv(text) {
  const rows = [];
  for (const line of text.replace(/^﻿/, "").split(/\r?\n/)) {
    if (!line.trim()) continue;
    const cells = [];
    let cur = "";
    let q = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (q) {
        if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; }
        else if (c === '"') q = false;
        else cur += c;
      } else if (c === '"') q = true;
      else if (c === ",") { cells.push(cur); cur = ""; }
      else cur += c;
    }
    cells.push(cur);
    rows.push(cells);
  }
  return rows;
}

/** 底圖的縣市鍵用「台」，政府資料用「臺」 */
const norm = (s) => s.replaceAll("臺", "台").trim();

/**
 * 政府資料用 2018 年後的名稱（桃園區、頭份市、員林市），底圖是 2010 年版（桃園市、頭份鎮、員林鎮）：
 * 鍵是去掉行政層級字的短名（桃園、頭份、員林），先試全名、再試短名；兩個都對不到就回 undefined（不猜）。
 */
function matchTown(t, name) {
  const full = norm(name);
  const stem = full.length > 2 ? full.slice(0, -1) : full;
  const keys = Object.keys(t);
  return keys.find((k) => norm(t[k].n) === full) ?? keys.find((k) => k === full) ?? keys.find((k) => k === stem);
}

/**
 * @param {string} twCsv 台水 qual5.csv 內容
 * @param {string} tpCsv 北水 CSV 內容
 * @param {{town: Record<string,{t: Record<string,{n:string}>}>}} geo geo-town.json
 */
function build(twCsv, tpCsv, geo) {
  const rows = parseCsv(twCsv);
  const head = rows[0];
  const col = (name) => head.indexOf(name);
  const [iItem, iCounty, iTown, iVal, iUnit] = ["檢驗項目", "縣市別", "鄉鎮市區別", "檢驗數值", "單位"].map(col);
  if ([iItem, iCounty, iTown, iVal, iUnit].includes(-1)) throw new Error("台水 CSV 欄位不符：" + head.join("|"));

  const towns = {};
  const unmatched = [];
  const dup = [];
  for (const r of rows.slice(1)) {
    if (r[iItem] !== "總硬度") throw new Error("非預期的檢驗項目：" + r[iItem]);
    if (!/毫克\/公升|mg\/L/i.test(r[iUnit])) throw new Error("非預期的單位：" + r[iUnit]);
    const v = Number(r[iVal]);
    if (!Number.isFinite(v) || v <= 0) throw new Error("數值不合法：" + r.join(","));
    const county = norm(r[iCounty]);
    const g = geo.town[county];
    const key = g && matchTown(g.t, r[iTown]);
    if (!key) { unmatched.push(`${r[iCounty]}${r[iTown]}`); continue; }
    towns[county] ??= {};
    if (key in towns[county]) dup.push(`${county}${key}`);
    towns[county][key] = [v, r[iTown].trim()];
  }
  if (unmatched.length) throw new Error("對不到底圖的鄉鎮：" + unmatched.join("、"));
  if (dup.length) throw new Error("重複的鄉鎮：" + dup.join("、"));

  // 北水：「總硬度」那一列，淨水場欄位名稱結尾是「淨水場數值」
  const tp = parseCsv(tpCsv);
  const th = tp[0];
  const hard = tp.find((r) => r[1] === "總硬度");
  if (!hard) throw new Error("北水 CSV 找不到總硬度");
  const plants = [];
  th.forEach((name, i) => {
    const m = /^(.+淨水場)數值$/.exec(name);
    if (m) plants.push({ name: m[1], value: Number(hard[i]) });
  });
  if (plants.length !== 3 || plants.some((p) => !Number.isFinite(p.value))) throw new Error("北水淨水場欄位不符");
  const limit = Number(hard[th.indexOf("水質標準限值")]);

  const count = Object.values(towns).reduce((a, c) => a + Object.keys(c).length, 0);
  const vals = Object.values(towns).flatMap((c) => Object.values(c).map((x) => x[0]));
  return { count, min: Math.min(...vals), max: Math.max(...vals), towns, taipei: { plants, limit } };
}

async function main() {
  const dirArg = process.argv.indexOf("--dir");
  let twCsv, tpCsv;
  if (dirArg > -1) {
    const d = process.argv[dirArg + 1];
    twCsv = fs.readFileSync(path.join(d, "qual5.csv"), "utf8");
    tpCsv = fs.readFileSync(path.join(d, "tp.csv"), "utf8");
  } else {
    const get = async (u) => {
      const res = await fetch(u, { signal: AbortSignal.timeout(60000) });
      if (!res.ok) throw new Error(`${u}: HTTP ${res.status}`);
      return res.text();
    };
    [twCsv, tpCsv] = await Promise.all([get(TW_URL), get(TP_URL)]);
  }
  const geo = JSON.parse(fs.readFileSync(path.join(ROOT, "public/election/geo-town.json"), "utf8"));
  const b = build(twCsv, tpCsv, geo);
  const out = {
    generated: new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Taipei" }),
    // 資料集在 data.gov.tw 登記的最後更新日（CSV 本身沒有採樣日期）
    sourceUpdated: { taiwater: "2025-11-14", taipei: "2026-11-02" },
    taipei: b.taipei,
    towns: b.towns,
  };
  const file = path.join(ROOT, "src/features/water-hardness/data/hardness.json");
  fs.writeFileSync(file, JSON.stringify(out) + "\n");
  console.log(`${b.count} 個鄉鎮市區，${b.min}–${b.max} mg/L，北水 ${b.taipei.plants.map((p) => `${p.name}${p.value}`).join("、")} → ${path.relative(ROOT, file)}`);
}

module.exports = { build, parseCsv, norm, matchTown };
if (require.main === module) main().catch((e) => { console.error(e.message); process.exit(1); });
