// 日本氣象廳「平年値（年・月ごとの値）」1991～2020 → src/features/japan-weather/data/jma-normals.json（2026-12-02，流量待辦：札幌、那霸等新城市）。
// 用法：node scripts/gen-climate-jma.mjs（需要網路；結果進 git，頁面不會在執行時連氣象廳）
// 來源頁：https://www.data.jma.go.jp/stats/etrn/view/nml_sfc_ym.php?prec_no=<>&block_no=<>&view=a1（降水日數）／a2（氣溫）／a3（雪日數）
import { writeFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";

const STATIONS = {
  sapporo: { prec: 14, block: 47412, name: "札幌" },
  naha: { prec: 91, block: 47936, name: "那覇" },
  kyoto: { prec: 61, block: 47759, name: "京都" },
  nagoya: { prec: 51, block: 47636, name: "名古屋" },
  hiroshima: { prec: 67, block: 47765, name: "広島" },
  sendai: { prec: 34, block: 47590, name: "仙台" },
  // 2026-12-08 追加（台灣有直飛的四城；金沢的機場在小松，天氣看金沢市區測站）
  kumamoto: { prec: 86, block: 47819, name: "熊本" },
  kagoshima: { prec: 88, block: 47827, name: "鹿児島" },
  hakodate: { prec: 23, block: 47430, name: "函館" },
  kanazawa: { prec: 56, block: 47605, name: "金沢" },
};

async function rows(prec, block, view) {
  const res = await fetch(`https://www.data.jma.go.jp/stats/etrn/view/nml_sfc_ym.php?prec_no=${prec}&block_no=${block}&year=&month=&day=&view=${view}`, {
    headers: { "user-agent": "Mozilla/5.0" },
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`${prec}/${block}/${view}: HTTP ${res.status}`);
  let t = await res.text();
  t = t.replace(/<script[\s\S]*?<\/script>/g, "");
  const title = t.match(/([^\s>|]+)（[^）)]*[）)]\s*平年値/)?.[1] ?? "?";
  const text = t.replace(/<[^>]+>/g, "|").replace(/\s+/g, " ").replace(/(?:\s*\|\s*)+/g, "|");
  const out = [];
  for (let m = 1; m <= 12; m++) {
    const r = text.match(new RegExp(String.raw`\|${m}月\|([^|]+(?:\|[^|]+){0,20})`));
    out.push(r[0].split("|").slice(2));
  }
  return { title, out };
}
const num = (s) => (s === "---" || s === undefined ? 0 : Number(String(s).replace(/[^\d.-]/g, "")));

const cities = {};
for (const [id, s] of Object.entries(STATIONS)) {
  const [a1, a2, a3] = [await rows(s.prec, s.block, "a1"), await rows(s.prec, s.block, "a2"), await rows(s.prec, s.block, "a3")];
  if (a2.title !== s.name) throw new Error(`${id}: 地點名稱對不上（${a2.title} ≠ ${s.name}）`);
  cities[id] = {
    station: s.name,
    precNo: s.prec,
    stationNo: s.block,
    months: Array.from({ length: 12 }, (_, i) => ({
      mean: num(a2.out[i][0]),
      high: num(a2.out[i][1]),
      low: num(a2.out[i][2]),
      precip: num(a1.out[i][2]),
      rainyDays: num(a1.out[i][5]), // ≧1.0mm
      snowDays: num(a3.out[i][13]), // 雪日数
    })),
  };
  console.log(id, a2.title, JSON.stringify(cities[id].months[0]), JSON.stringify(cities[id].months[7]));
  await sleep(1500);
}
writeFileSync(new URL("../src/features/japan-weather/data/jma-normals.json", import.meta.url), JSON.stringify({ source: "気象庁 平年値（1991〜2020年の30年平均）", period: [1991, 2020], generatedAt: new Date().toISOString().slice(0, 10), cities }, null, 1) + "\n");
