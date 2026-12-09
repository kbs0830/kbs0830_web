// 產生 src/features/thsr/data/fares.json：高鐵起訖站票價（2026-12-09，日文版 /ja/tools/thsr 的運賃表用）。
// 端點：GET /v2/Rail/THSR/ODFare（每組起訖站：標準車廂對號座／商務車廂／自由座的各票種票價）。
// 只在改版或票價調整時手動跑一次（1 次 TDX 呼叫＋token）；網站執行時不打 TDX、直接讀這份 JSON，不吃全站每分鐘 5 次的額度。
// 金鑰：scripts/lib/tdx.mjs 讀 .env.local；金鑰與 token 不印出來。
// 用法：node scripts/build-thsr-fares.mjs
// 驗證：12 站兩兩都有三種成人票價、去回程同價、越遠越貴（同一方向往外延伸票價不會變便宜）、商務 > 標準 ≥ 自由座；對不上就失敗，不猜。
import fs from "node:fs";
import path from "node:path";
import { tdxGet } from "./lib/tdx.mjs";

const ROOT = path.join(import.meta.dirname, "..");
const OUT = path.join(ROOT, "src", "features", "thsr", "data", "fares.json");
// 站序跟 timetable.json 一樣：0=南港 … 11=左營
const IDS = ["0990", "1000", "1010", "1020", "1030", "1035", "1040", "1043", "1047", "1050", "1060", "1070"];

const list = await tdxGet("/v2/Rail/THSR/ODFare");
if (!Array.isArray(list) || list.length < 100) throw new Error(`起訖組數不對：${list?.length}`);

// TDX 的票種代碼（TicketType／FareClass／CabinClass）每個欄位都有，先印出全部組合，人工對照 TDX 文件確認哪個是成人一般票
const combos = new Map();
for (const od of list) for (const f of od.Fares ?? []) {
  const k = `TicketType=${f.TicketType} FareClass=${f.FareClass} CabinClass=${f.CabinClass}`;
  combos.set(k, (combos.get(k) ?? 0) + 1);
}
for (const [k, c] of combos) console.log(`${k}  ×${c}`);

// TDX 文件（Rail ODFare）：TicketType 1=一般票（單程）；FareClass 1=成人；CabinClass 1=標準座車廂、2=商務座車廂、3=自由座車廂
const pick = (fares, cabin) => fares.find((f) => f.TicketType === 1 && f.FareClass === 1 && f.CabinClass === cabin)?.Price;
const n = IDS.length;
const std = Array.from({ length: n }, () => Array(n).fill(0));
const biz = Array.from({ length: n }, () => Array(n).fill(0));
const free = Array.from({ length: n }, () => Array(n).fill(0));
let effective = "";
let updated = "";
for (const od of list) {
  const a = IDS.indexOf(od.OriginStationID);
  const b = IDS.indexOf(od.DestinationStationID);
  if (a < 0 || b < 0) throw new Error(`不認得的站 ${od.OriginStationID}→${od.DestinationStationID}`);
  if (a === b) continue;
  const s = pick(od.Fares, 1);
  const z = pick(od.Fares, 2);
  const f = pick(od.Fares, 3);
  if (![s, z, f].every((v) => Number.isInteger(v) && v > 0)) throw new Error(`${IDS[a]}→${IDS[b]} 缺票價：${s}/${z}/${f}`);
  std[a][b] = s;
  biz[a][b] = z;
  free[a][b] = f;
  if (od.EffectiveDate && od.EffectiveDate > effective) effective = od.EffectiveDate;
  if (od.UpdateTime && od.UpdateTime > updated) updated = od.UpdateTime;
}
for (let a = 0; a < n; a++)
  for (let b = 0; b < n; b++) {
    if (a === b) continue;
    for (const [name, m] of [["標準", std], ["商務", biz], ["自由", free]]) {
      if (!m[a][b]) throw new Error(`${name} ${a}→${b} 沒有資料`);
      if (m[a][b] !== m[b][a]) throw new Error(`${name} ${a}→${b} 去回程不同價：${m[a][b]} vs ${m[b][a]}`);
    }
    if (!(biz[a][b] > std[a][b] && std[a][b] >= free[a][b])) throw new Error(`${a}→${b} 票價大小不合理`);
    // 從 a 出發，往同方向多坐一站不會變便宜
    const next = b > a ? b + 1 : b - 1;
    if (next >= 0 && next < n && next !== a && std[a][next] < std[a][b]) throw new Error(`${a}→${next} 比 ${a}→${b} 便宜`);
  }

const out = {
  source: {
    label: "交通部運輸資料流通服務平臺（TDX）高鐵起訖站間票價",
    url: "https://tdx.transportdata.tw/api-service/swagger/basic/268fc230-2e04-471b-a728-a726167c1cfc#/THSR/THSRApi_ODFare_2121",
  },
  effective: effective.slice(0, 10) || null,
  updated: updated.slice(0, 10),
  // [起站][訖站]，新台幣，成人單程
  standard: std,
  business: biz,
  nonReserved: free,
};
fs.writeFileSync(OUT, `${JSON.stringify(out)}\n`);
console.log(`stations=${n} effective=${out.effective} updated=${out.updated} 台北→左營 標準 ${std[1][11]} 商務 ${biz[1][11]} 自由 ${free[1][11]} → ${path.relative(process.cwd(), OUT)}`);
