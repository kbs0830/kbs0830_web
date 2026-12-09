// 產生 src/features/thsr/data/timetable.json：高鐵時刻表（2026-12-03 改用 TDX「高鐵 一般時刻表」，取代解析官網 PDF 的 build-thsr-timetable.py）。
// 端點：GET /v2/Rail/THSR/GeneralTimetable（每班車：停靠站、到站／出發時間、週一～日是否行駛）。
// 金鑰：scripts/lib/tdx.mjs 讀 .env.local 的 TDX_CLIENT_ID／TDX_CLIENT_SECRET；金鑰與 token 不印出來。
// 用法：node scripts/build-thsr-timetable.mjs   （在正式站資料夾或有 .env.local 的位置跑；worktree 會往上找）
// 輸出格式跟舊 PDF 版一樣：每班 {no, dir, stops:[[站序 0=南港…11=左營, 分鐘]], days}，時間＝出發時間（終點站＝抵達時間）。
// 驗證：南下（Direction 0）車次全奇數、北上全偶數；時間沿行駛方向遞增（跨午夜自動加 1440）；對不上就失敗，不猜。
import fs from "node:fs";
import path from "node:path";
import { tdxGet } from "./lib/tdx.mjs";

const ROOT = path.join(import.meta.dirname, "..");
const OUT = path.join(ROOT, "src", "features", "thsr", "data", "timetable.json");
const IDS = ["0990", "1000", "1010", "1020", "1030", "1035", "1040", "1043", "1047", "1050", "1060", "1070"];
const ZH = ["南港", "台北", "板橋", "桃園", "新竹", "苗栗", "台中", "彰化", "雲林", "嘉義", "台南", "左營"];
const EN = ["Nangang", "Taipei", "Banqiao", "Taoyuan", "Hsinchu", "Miaoli", "Taichung", "Changhua", "Yunlin", "Chiayi", "Tainan", "Zuoying"];
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

const list = await tdxGet("/v2/Rail/THSR/GeneralTimetable");
if (!Array.isArray(list) || list.length < 100) throw new Error(`班次數不對：${list?.length}`);

const toMin = (s) => {
  const [h, m] = s.split(":").map(Number);
  return h * 60 + m;
};
const trains = [];
let effective = "";
let updated = "";
for (const it of list) {
  effective = it.EffectiveDate > effective ? it.EffectiveDate : effective;
  updated = it.UpdateTime > updated ? it.UpdateTime : updated;
  const g = it.GeneralTimetable;
  const no = Number(g.GeneralTrainInfo.TrainNo);
  const dir = g.GeneralTrainInfo.Direction === 0 ? "S" : "N";
  if (dir === "S" ? no % 2 === 0 : no % 2 === 1) throw new Error(`車次 ${no} 奇偶與方向 ${dir} 不符`);
  const stops = [];
  let prev = -1;
  let add = 0;
  const seq = g.StopTimes.toSorted((a, b) => a.StopSequence - b.StopSequence);
  for (const [k, s] of seq.entries()) {
    const idx = IDS.indexOf(s.StationID);
    if (idx < 0) throw new Error(`車次 ${no}：不認得的站 ${s.StationID}`);
    // 終點站取「抵達時間」（TDX 終點站的 DepartureTime 是回頭下一趟的發車時間，不是這班的）；其他站取出發時間
    const last = k === seq.length - 1;
    let t = toMin((last ? s.ArrivalTime : s.DepartureTime) ?? s.DepartureTime ?? s.ArrivalTime) + add;
    if (t < prev) {
      add += 1440;
      t += 1440;
    }
    prev = t;
    stops.push([idx, t]);
  }
  for (let i = 1; i < stops.length; i++) {
    const ok = dir === "S" ? stops[i][0] > stops[i - 1][0] : stops[i][0] < stops[i - 1][0];
    if (!ok || stops[i][1] < stops[i - 1][1]) throw new Error(`車次 ${no}：站序或時間不遞增`);
  }
  const flags = DAYS.map((d) => (g.ServiceDay[d] ? 1 : 0));
  trains.push({ no, dir, stops, days: flags.every(Boolean) ? null : flags });
}
trains.sort((a, b) => a.no - b.no);
if (new Set(trains.map((t) => t.no)).size !== trains.length) throw new Error("車次重複");

const out = {
  source: {
    label: "交通部運輸資料流通服務平臺（TDX）高鐵一般時刻表",
    labelEn: "MOTC TDX Transport Data eXchange, THSR general timetable",
    url: "https://tdx.transportdata.tw/api-service/swagger/basic/268fc230-2e04-471b-a728-a726167c1cfc#/THSR/THSRApi_GeneralTimetable_2122",
  },
  effective,
  printed: updated.slice(0, 10),
  stations: ZH.map((zh, i) => ({ zh, en: EN[i] })),
  trains,
};
fs.writeFileSync(OUT, `${JSON.stringify(out)}\n`);
console.log(`trains=${trains.length} effective=${effective} updated=${updated.slice(0, 10)} → ${path.relative(process.cwd(), OUT)}`);
