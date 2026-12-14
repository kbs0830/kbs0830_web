// 首頁「今日市場氣氛」資料（2026-12-14，TODO「首頁每日市場氣氛」）：抓台股加權、日經 225、那斯達克綜合的收盤與漲跌%，
// 用本機 Ollama 寫一句輕鬆的氣氛句（中英日），寫進 data/market-mood.json。首頁桌機「02 Live」的小卡經 /api/home-live 讀它。
//
// 執行：node scripts/market-mood.js [--force] [--no-ai]
//   - 沒有 --force 時，上次抓的時間在 3 小時內就不抓（一天排 2 次，手動多跑也不會一直打來源）
//   - 排程：scripts/setup-market-mood.ps1（每天 07:10、15:10；要使用者自己跑，見那支開頭）
// 來源（都不用金鑰）：
//   - 台股加權：TWSE OpenAPI https://openapi.twse.com.tw/v1/exchangeReport/MI_INDEX（證交所官方，收盤後更新）
//   - 日經 225、那斯達克綜合：先抓 Yahoo Finance chart JSON（非官方、站上日幣走勢也用；當天收盤就有），
//     抓不到再用 FRED（美國聖路易聯準銀行，官方）fredgraph.csv 的 NIKKEI225、NASDAQCOM（晚一天）
//   （Stooq 的 CSV 2026-12 起要瀏覽器驗證，不用。使用者 12/14：「你可以去爬市場資料」——一天只抓幾次、一般 UA、不帶個人資料、頁面標來源）
// 失敗處理：每個來源各自的：抓不到就留上一次的那筆。Ollama 掛掉或句子檢查不過（有建議、預測字眼、太長）就用依漲跌決定的固定句子。
// 檔案位置：MARKET_MOOD_FILE，否則 DATA_DIR（或 <repo>/data）/market-mood.json——跟 src/shared/server/data-file.ts 的 dataFile() 同一套規則。
const fs = require("node:fs");
const path = require("node:path");
const { writeJsonAtomic } = require("./lib/safe-json.js");
const { parseTwse, parseFred, parseYahoo, fallbackMood, checkMood, moodPrompt } = require("./lib/market-mood.js");

const OLLAMA = process.env.OLLAMA_URL ?? "http://127.0.0.1:11434";
const MODEL = process.env.OLLAMA_MODEL ?? "gemma3:4b"; // 跟「問我」同一個（src/features/ai/lib/ollama.ts CHAT_MODEL）
const FILE = process.env.MARKET_MOOD_FILE || path.join(process.env.DATA_DIR || path.join(__dirname, "..", "data"), "market-mood.json");
const MIN_GAP_MS = 3 * 3600_000;
const UA = "Mozilla/5.0 (compatible; kbs0830.com market-mood; +https://kbs0830.com)"; // 一般 UA、不帶個人資料

const args = new Set(process.argv.slice(2));

function readOld() {
  try {
    return JSON.parse(fs.readFileSync(FILE, "utf8"));
  } catch {
    return null;
  }
}

async function getText(url) {
  const res = await fetch(url, { headers: { "user-agent": UA, accept: "application/json, text/csv, */*" }, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.text();
}

async function fetchTaiex() {
  return parseTwse(JSON.parse(await getText("https://openapi.twse.com.tw/v1/exchangeReport/MI_INDEX")));
}

async function fetchFred(series, id) {
  // 只要最近一個月（夠找到兩個交易日），不抓整份歷史
  const from = new Date(Date.now() - 31 * 86400_000).toISOString().slice(0, 10);
  return parseFred(await getText(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${series}&cosd=${from}`), id);
}

// Yahoo 先、FRED 後（各自 try）
async function fetchIndex(symbol, series, id) {
  try {
    const v = parseYahoo(JSON.parse(await getText(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=10d&interval=1d`)), id);
    if (v) return v;
  } catch {}
  return fetchFred(series, id);
}

async function askOllama(indices) {
  const res = await fetch(`${OLLAMA}/api/chat`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    signal: AbortSignal.timeout(120_000), // 冷啟動載模型要一點時間
    body: JSON.stringify({
      model: MODEL,
      stream: false,
      format: "json",
      options: { temperature: 0.7 },
      messages: [{ role: "user", content: moodPrompt(indices) }],
    }),
  });
  if (!res.ok) throw new Error(`ollama ${res.status}`);
  const j = await res.json();
  return JSON.parse(j.message?.content ?? "null");
}

async function main() {
  const old = readOld();
  if (!args.has("--force") && old?.fetchedAt && Date.now() - new Date(old.fetchedAt).getTime() < MIN_GAP_MS) {
    console.log(`上次 ${old.fetchedAt} 抓過（3 小時內），跳過；要重抓加 --force`);
    return;
  }
  const oldById = new Map((old?.indices ?? []).map((i) => [i.id, i]));
  const jobs = [
    ["taiex", fetchTaiex],
    ["nikkei", () => fetchIndex("^N225", "NIKKEI225", "nikkei")],
    ["nasdaq", () => fetchIndex("^IXIC", "NASDAQCOM", "nasdaq")],
  ];
  const indices = [];
  const errors = [];
  for (const [id, fn] of jobs) {
    try {
      const v = await fn();
      if (!v) throw new Error("解析不到");
      indices.push(v);
    } catch (e) {
      errors.push(`${id}: ${e instanceof Error ? e.message : e}`);
      if (oldById.has(id)) indices.push({ ...oldById.get(id), stale: true }); // 留上一次的
    }
  }
  if (!indices.length) {
    console.error("三個來源都抓不到，也沒有上一次的資料：", errors.join("；"));
    process.exitCode = 1;
    return;
  }

  // 指數跟上次一樣（同日期、同收盤）就沿用上次的句子，不必再叫 GPU
  const key = indices.map((i) => `${i.id}:${i.date}:${i.close}`).join("|");
  let mood = old?.key === key && old?.mood ? old.mood : null;
  let moodBy = mood ? old.moodBy : null;
  if (!mood && !args.has("--no-ai")) {
    for (let attempt = 0; attempt < 2 && !mood; attempt++) {
      try {
        mood = checkMood(await askOllama(indices));
        if (mood) moodBy = "ai";
      } catch (e) {
        errors.push(`ollama: ${e instanceof Error ? e.message : e}`);
        break;
      }
    }
  }
  if (!mood) {
    mood = fallbackMood(indices);
    moodBy = "fixed";
  }

  const out = { fetchedAt: new Date().toISOString(), key, indices, mood, moodBy, model: moodBy === "ai" ? MODEL : null, errors };
  if (!writeJsonAtomic(FILE, out)) {
    console.error("寫不進", FILE);
    process.exitCode = 1;
    return;
  }
  for (const i of indices) console.log(`${i.id.padEnd(7)} ${i.date} ${i.close} ${i.changePct >= 0 ? "+" : ""}${i.changePct}%${i.stale ? "（上一次的）" : ""}`);
  console.log(`氣氛句（${moodBy}）：${mood["zh-Hant"]} / ${mood.en} / ${mood.ja}`);
  if (errors.length) console.log("問題：", errors.join("；"));
  console.log("→", FILE);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
