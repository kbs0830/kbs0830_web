// 產生 src/features/freeway/data/sections.json：國道路段靜態資料（2026-12-06，/tools/freeway）。
// 端點：GET /v2/Road/Traffic/Section/Freeway（每段：SectionID、國道名稱、方向、起訖交流道、起訖里程、長度、速限）。
// 網站執行時不打這支（路段一年才變幾次），即時資料（TravelTime／TravelSpeed／CongestionLevel）才走 shared/tdx 的快取。
// 金鑰：scripts/lib/tdx.mjs 讀 .env.local；金鑰與 token 不印出來。用法：node scripts/build-freeway-sections.mjs
// 驗證：每段有 id／里程／長度；同一條路同方向依里程排序後不重疊（對不上就失敗，不猜）。
import fs from "node:fs";
import path from "node:path";
import { tdxGet } from "./lib/tdx.mjs";

const OUT = path.join(import.meta.dirname, "..", "src", "features", "freeway", "data", "sections.json");
const res = await tdxGet("/v2/Road/Traffic/Section/Freeway");
const list = res?.Sections;
if (!Array.isArray(list) || list.length < 300) throw new Error(`路段數不對：${list?.length}`);

// "319K+600" → 319.6
const km = (m) => {
  const mm = /^(\d+)K\+(\d+)$/.exec(m ?? "");
  if (!mm) throw new Error(`里程格式不對：${m}`);
  return Number(mm[1]) + Number(mm[2]) / 1000;
};

const sections = list.map((s) => {
  const a = km(s.SectionMile.StartKM);
  const b = km(s.SectionMile.EndKM);
  if (!s.SectionID || !(s.SectionLength > 0) || !s.RoadName || !s.RoadDirection) throw new Error(`欄位缺：${s.SectionID}`);
  // 北上／西向的里程是遞減的，統一存成 lo<hi
  return { id: s.SectionID, road: s.RoadName, dir: s.RoadDirection, lo: Math.min(a, b), hi: Math.max(a, b), len: s.SectionLength, from: s.RoadSection.Start, to: s.RoadSection.End, limit: s.SpeedLimit ?? null };
});
if (new Set(sections.map((s) => s.id)).size !== sections.length) throw new Error("SectionID 重複");

// 同路同方向：依里程排序後，相鄰兩段不可重疊超過 0.05 公里
const groups = Map.groupBy(sections, (s) => `${s.road}|${s.dir}`);
for (const [k, v] of groups) {
  const o = v.toSorted((x, y) => x.lo - y.lo);
  for (let i = 1; i < o.length; i++) if (o[i].lo < o[i - 1].hi - 0.05) throw new Error(`${k} 里程重疊：${o[i - 1].id}／${o[i].id}`);
}

fs.writeFileSync(OUT, JSON.stringify({ updated: res.UpdateTime ?? null, linkVersion: res.LinkVersion ?? null, sections }));
console.log(`寫入 ${sections.length} 段、${groups.size} 條路方向 → ${path.relative(process.cwd(), OUT)}`);
