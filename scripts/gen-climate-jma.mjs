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
  // 2026-12-15 追加（TDX 表定有台灣直飛的七城：岡山 OKJ、米子 YGJ、宮崎 KMI、佐賀 HSG、高松 TAK、松山 MYJ、新潟 KIJ）
  okayama: { prec: 66, block: 47768, name: "岡山" },
  yonago: { prec: 69, block: 47744, name: "米子" },
  miyazaki: { prec: 87, block: 47830, name: "宮崎" },
  saga: { prec: 85, block: 47813, name: "佐賀" },
  takamatsu: { prec: 72, block: 47891, name: "高松" },
  matsuyama: { prec: 73, block: 47887, name: "松山" },
  niigata: { prec: 54, block: 47604, name: "新潟" },
};
// 只抓還沒在 jma-normals.json 裡的城市（已上線城市的數字不動）；用法：node scripts/gen-climate-jma.mjs [城市id…]（不給＝全部缺的）
import { readFileSync, existsSync } from "node:fs";
const OUT = new URL("../src/features/japan-weather/data/jma-normals.json", import.meta.url);
const existing = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : null;
const want = process.argv.slice(2);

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

const cities = { ...(existing?.cities ?? {}) };
for (const [id, s] of Object.entries(STATIONS)) {
  if (want.length ? !want.includes(id) : cities[id]) continue;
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
writeFileSync(OUT, JSON.stringify({ source: "気象庁 平年値（1991〜2020年の30年平均）", period: [1991, 2020], generatedAt: existing?.generatedAt ?? new Date().toISOString().slice(0, 10), addedAt: { ...(existing?.addedAt ?? {}), ...Object.fromEntries(Object.keys(cities).filter((id) => !existing?.cities?.[id]).map((id) => [id, new Date().toISOString().slice(0, 10)])) }, cities }, null, 1) + "\n");
